import { GoogleGenAI } from '@google/genai';
import { z } from 'zod';
import { Announcement } from '../../models/Announcement.model.js';
import { Assignment } from '../../models/Assignment.model.js';
import { Attendance } from '../../models/Attendance.model.js';
import { Batch } from '../../models/Batch.model.js';
import { Form } from '../../models/Form.model.js';
import { FormResponse } from '../../models/FormResponse.model.js';
import { Session } from '../../models/Session.model.js';
import { Student } from '../../models/Student.model.js';
import { Submission } from '../../models/Submission.model.js';
import { AppError } from '../../utils/AppError.js';
import {
  buildAssistantSystemInstruction,
  buildInteractionInputSteps,
  buildStudentAssistantSnapshot,
  extractTextFromInteractionEvent,
  mapGeminiErrorToUserMessage,
} from '../../utils/studentAssistantContext.js';

const chatMessageSchema = z.object({
  role: z.enum(['user', 'assistant']),
  text: z.string().trim().min(1).max(3000),
});

const assistantChatBodySchema = z.object({
  messages: z.array(chatMessageSchema).min(1).max(20),
  focusedAssignmentId: z.string().trim().max(128).optional(),
  previewStudentId: z.string().trim().max(128).optional(),
});

function writeSseEvent(res, payload) {
  if (res.writableEnded || res.destroyed) return;
  res.write(`data: ${JSON.stringify(payload)}\n\n`);
}

function createGeminiClient(apiKey) {
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

async function loadScopedPortalContext(user, previewStudentId = '') {
  const isTeacher = user.role === 'teacher';
  let studentProfile = null;

  if (isTeacher && previewStudentId) {
    studentProfile = await Student.findOne({ id: previewStudentId }).lean();
  } else if (!isTeacher) {
    const ors = [];
    if (user.studentDocId) ors.push({ id: user.studentDocId });
    if (user.email) ors.push({ email: user.email });
    if (ors.length > 0) {
      studentProfile = await Student.findOne({ $or: ors }).lean();
    }
  }

  const studentIds = studentProfile?.id
    ? [studentProfile.id]
    : user.studentDocId
      ? [user.studentDocId]
      : [];

  const submissionFilter = studentProfile || !isTeacher
    ? {
        $or: [
          ...(!isTeacher && user.uid ? [{ studentUid: user.uid }] : []),
          ...(studentIds.length > 0 ? [{ studentId: { $in: studentIds } }] : []),
        ],
      }
    : {};

  const attendanceFilter = studentProfile || !isTeacher
    ? {
        $or: [
          ...(studentIds.length > 0 ? [{ studentId: { $in: studentIds } }] : []),
          ...(!isTeacher && user.email ? [{ studentEmail: user.email }] : []),
          ...(studentProfile?.email ? [{ studentEmail: studentProfile.email }] : []),
        ],
      }
    : {};

  const responseFilter = studentProfile?.email
    ? { respondentEmail: studentProfile.email }
    : user.email
      ? { respondentEmail: user.email }
      : { _id: null };

  const safeSubmissionQuery =
    submissionFilter.$or && submissionFilter.$or.length === 0
      ? Promise.resolve([])
      : Submission.find(submissionFilter).lean();

  const safeAttendanceQuery =
    attendanceFilter.$or && attendanceFilter.$or.length === 0
      ? Promise.resolve([])
      : Attendance.find(attendanceFilter).lean();

  const [
    batches,
    assignments,
    submissions,
    attendance,
    sessions,
    announcements,
    forms,
    formResponses,
  ] = await Promise.all([
    Batch.find({ status: 'active' }).lean(),
    Assignment.find({ status: 'published' }).lean(),
    safeSubmissionQuery,
    safeAttendanceQuery,
    Session.find({ status: { $ne: 'completed' } }).lean(),
    Announcement.find({ status: 'published' }).lean(),
    Form.find({ status: 'published' }).lean(),
    FormResponse.find(responseFilter).lean(),
  ]);

  return {
    studentProfile,
    batches,
    assignments,
    submissions,
    attendance,
    sessions,
    announcements,
    forms,
    formResponses,
  };
}

export async function streamStudentAssistantChat(req, res, next) {
  let headersFlushed = false;
  try {
    const parsed = assistantChatBodySchema.safeParse(req.body);
    if (!parsed.success) {
      throw new AppError('Please enter a valid message to send to SMIT Study AI.', 400);
    }

    const apiKey = String(process.env.GEMINI_API_KEY || '').trim();
    if (!apiKey) {
      return res.status(503).json({
        ok: false,
        code: 'GEMINI_KEY_MISSING',
        error:
          'SMIT Study AI requires GEMINI_API_KEY to be set on the server (Settings -> Secrets / Vercel Env).',
      });
    }

    const { messages, focusedAssignmentId = '', previewStudentId = '' } = parsed.data;
    const context = await loadScopedPortalContext(req.user, previewStudentId);
    const snapshot = buildStudentAssistantSnapshot({
      user: req.user,
      ...context,
      focusedAssignmentId,
    });

    const systemInstruction = buildAssistantSystemInstruction(snapshot);
    const inputSteps = buildInteractionInputSteps(messages, snapshot.focusedAssignmentTitle);
    if (inputSteps.length === 0 || inputSteps[inputSteps.length - 1].type !== 'user_input') {
      throw new AppError('Your message cannot be empty.', 400);
    }

    const ai = createGeminiClient(apiKey);
    const abortController = new AbortController();
    let clientClosed = false;
    req.on('close', () => {
      clientClosed = true;
      abortController.abort();
    });

    const stream = await ai.interactions.create(
      {
        model: 'gemini-helium',
        input: inputSteps,
        system_instruction: systemInstruction,
        generation_config: {
          thinking_level: 'low',
        },
        stream: true,
        store: false,
      },
      { signal: abortController.signal }
    );

    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders?.();
    headersFlushed = true;

    writeSseEvent(res, {
      type: 'meta',
      studentName: snapshot.student.name,
      batchName: snapshot.student.batchName,
      focusedAssignmentTitle: snapshot.focusedAssignmentTitle,
      pendingCount: snapshot.assignmentStats.pending,
      attendanceRate: snapshot.attendance.ratePercent,
    });

    for await (const event of stream) {
      if (clientClosed || res.writableEnded || res.destroyed) break;
      if (event?.event_type === 'error') {
        const mapped = mapGeminiErrorToUserMessage(event?.error || event);
        writeSseEvent(res, {
          type: 'error',
          code: mapped.code,
          error: mapped.message,
        });
        res.end();
        return;
      }
      const chunkText = extractTextFromInteractionEvent(event);
      if (chunkText) {
        writeSseEvent(res, { type: 'delta', text: chunkText });
      }
    }

    if (!clientClosed && !res.writableEnded) {
      writeSseEvent(res, { type: 'done' });
      res.end();
    }
  } catch (err) {
    if (err?.name === 'AbortError') {
      if (!res.writableEnded) res.end();
      return;
    }
    if (err instanceof AppError) {
      return next(err);
    }
    const mapped = mapGeminiErrorToUserMessage(err);
    if (headersFlushed) {
      writeSseEvent(res, {
        type: 'error',
        code: mapped.code,
        error: mapped.message,
      });
      if (!res.writableEnded) res.end();
      return;
    }
    return res.status(mapped.status).json({
      ok: false,
      code: mapped.code,
      error: mapped.message,
    });
  }
}
