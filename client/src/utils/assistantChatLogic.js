export function isSafeAssistantHref(raw) {
  if (!raw || typeof raw !== 'string') return false;
  try {
    const parsed = new URL(raw.trim());
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function consumeSseChunk(carryBuffer, nextChunkText) {
  const combined = `${carryBuffer || ''}${nextChunkText || ''}`.replace(/\r\n/g, '\n');
  const frames = combined.split('\n\n');
  const remainder = frames.pop() ?? '';
  const events = [];

  for (const frame of frames) {
    const dataLines = frame
      .split('\n')
      .filter((line) => line.startsWith('data:'))
      .map((line) => line.slice(5).trimStart());
    if (dataLines.length === 0) continue;
    const rawJson = dataLines.join('\n').trim();
    if (!rawJson || rawJson === '[DONE]') continue;
    try {
      const parsed = JSON.parse(rawJson);
      if (parsed && typeof parsed === 'object') {
        events.push(parsed);
      }
    } catch {
      // Ignore malformed partial frame
    }
  }

  return { events, remainder };
}

export function parseInlineMarkdownTokens(text) {
  if (!text) return [];
  const source = String(text);
  const pattern = /(\*\*[^*\n]+?\*\*|`[^`\n]+?`|\[[^\]\n]+?\]\([^\s)]+\)|https?:\/\/[^\s<)]+)/g;
  const tokens = [];
  let lastIndex = 0;
  let match;

  while ((match = pattern.exec(source)) !== null) {
    if (match.index > lastIndex) {
      tokens.push({ kind: 'text', value: source.slice(lastIndex, match.index) });
    }
    const token = match[0];
    if (token.startsWith('**') && token.endsWith('**') && token.length > 4) {
      tokens.push({ kind: 'bold', value: token.slice(2, -2) });
    } else if (token.startsWith('`') && token.endsWith('`') && token.length > 2) {
      tokens.push({ kind: 'code', value: token.slice(1, -1) });
    } else if (token.startsWith('[')) {
      const closeBracket = token.indexOf('](');
      const label = token.slice(1, closeBracket);
      const href = token.slice(closeBracket + 2, -1);
      if (isSafeAssistantHref(href)) {
        tokens.push({ kind: 'link', value: label, href });
      } else {
        tokens.push({ kind: 'text', value: label });
      }
    } else if (/^https?:\/\//i.test(token)) {
      const trimmed = token.replace(/[.,!?;:]+$/, '');
      const trailing = token.slice(trimmed.length);
      if (isSafeAssistantHref(trimmed)) {
        tokens.push({ kind: 'link', value: trimmed, href: trimmed });
        if (trailing) tokens.push({ kind: 'text', value: trailing });
      } else {
        tokens.push({ kind: 'text', value: token });
      }
    } else {
      tokens.push({ kind: 'text', value: token });
    }
    lastIndex = pattern.lastIndex;
  }

  if (lastIndex < source.length) {
    tokens.push({ kind: 'text', value: source.slice(lastIndex) });
  }
  return tokens;
}

export function parseAssistantMarkdownBlocks(markdown) {
  const source = String(markdown || '').replace(/\r\n/g, '\n');
  if (!source.trim()) return [];

  const lines = source.split('\n');
  const blocks = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];

    // Fenced code block (```lang)
    const fenceMatch = line.match(/^```([a-zA-Z0-9_+-]*)\s*$/);
    if (fenceMatch) {
      const lang = fenceMatch[1] || 'code';
      const codeLines = [];
      i += 1;
      while (i < lines.length && !lines[i].match(/^```\s*$/)) {
        codeLines.push(lines[i]);
        i += 1;
      }
      if (i < lines.length && lines[i].match(/^```\s*$/)) {
        i += 1;
      }
      blocks.push({ kind: 'code', lang, value: codeLines.join('\n') });
      continue;
    }

    // Blank line separator
    if (!line.trim()) {
      i += 1;
      continue;
    }

    // Heading (# / ## / ###)
    const headingMatch = line.match(/^(#{1,4})\s+(.+)$/);
    if (headingMatch) {
      blocks.push({
        kind: 'heading',
        level: headingMatch[1].length,
        text: headingMatch[2].trim(),
      });
      i += 1;
      continue;
    }

    // Unordered list
    if (/^\s*[-*•]\s+/.test(line)) {
      const items = [];
      while (i < lines.length && /^\s*[-*•]\s+/.test(lines[i])) {
        items.push(lines[i].replace(/^\s*[-*•]\s+/, '').trim());
        i += 1;
      }
      blocks.push({ kind: 'list', ordered: false, items });
      continue;
    }

    // Ordered list
    if (/^\s*\d+[.)]\s+/.test(line)) {
      const items = [];
      while (i < lines.length && /^\s*\d+[.)]\s+/.test(lines[i])) {
        items.push(lines[i].replace(/^\s*\d+[.)]\s+/, '').trim());
        i += 1;
      }
      blocks.push({ kind: 'list', ordered: true, items });
      continue;
    }

    // Paragraph (collect consecutive non-empty non-block lines)
    const paraLines = [];
    while (
      i < lines.length &&
      lines[i].trim() &&
      !lines[i].match(/^```/) &&
      !lines[i].match(/^#{1,4}\s+/) &&
      !/^\s*[-*•]\s+/.test(lines[i]) &&
      !/^\s*\d+[.)]\s+/.test(lines[i])
    ) {
      paraLines.push(lines[i].trim());
      i += 1;
    }
    if (paraLines.length > 0) {
      blocks.push({ kind: 'paragraph', text: paraLines.join(' ') });
    }
  }

  return blocks;
}

export function buildAssignmentExplainPrompt(assignment) {
  if (!assignment?.title) {
    return 'Explain my current assignment step-by-step in simple terms.';
  }
  return `Explain "${assignment.title}" step-by-step: what I need to build, key requirements, deadline, and a clean starter plan.`;
}

export function buildAssistantStarterPrompts({
  assignments = [],
  submissions = [],
  attendanceRate = null,
  focusedAssignment = null,
} = {}) {
  if (focusedAssignment?.title) {
    const shortTitle =
      focusedAssignment.title.length > 34
        ? `${focusedAssignment.title.slice(0, 31)}...`
        : focusedAssignment.title;
    return [
      {
        label: `Explain "${shortTitle}" step-by-step`,
        prompt: buildAssignmentExplainPrompt(focusedAssignment),
      },
      {
        label: 'Roman Urdu me samjhao',
        prompt: `Roman Urdu me "${focusedAssignment.title}" asaan lafzon me samjhao ke mujhe kya build karna hai aur kin points par zyada marks milenge.`,
      },
      {
        label: 'Build checklist & structure',
        prompt: `Give me a practical folder structure and checklist for "${focusedAssignment.title}" before submitting on GitHub.`,
      },
      {
        label: 'Review deadline & rules',
        prompt: `What is the exact deadline, marks breakdown, GitHub/Live URL rule, and current status of "${focusedAssignment.title}"?`,
      },
    ];
  }

  const submittedIds = new Set(submissions.map((s) => s.assignmentId).filter(Boolean));
  const nextPending = assignments.find((a) => !submittedIds.has(a.id)) || assignments[0] || null;
  const hasGrades = submissions.some((s) => typeof s.marks === 'number' || s.feedback);

  const prompts = [];
  if (nextPending) {
    const shortTitle =
      nextPending.title.length > 32 ? `${nextPending.title.slice(0, 29)}...` : nextPending.title;
    prompts.push({
      label: `Explain "${shortTitle}"`,
      prompt: buildAssignmentExplainPrompt(nextPending),
    });
  } else {
    prompts.push({
      label: 'Explain my next task',
      prompt: 'Check my portal assignments and tell me what I should work on first.',
    });
  }

  prompts.push({
    label: 'Meri pending deadlines batao',
    prompt: 'Roman Urdu me meri sab pending assignments, deadlines, aur open forms ka quick summary batao.',
  });

  prompts.push({
    label: attendanceRate !== null ? `Attendance (${attendanceRate}%) & schedule` : 'Attendance & upcoming classes',
    prompt: 'Show my attendance record summary, percentage, and any upcoming sessions or announcements.',
  });

  prompts.push({
    label: hasGrades ? 'Review my marks & feedback' : 'Project ideas & debugging help',
    prompt: hasGrades
      ? 'Review my submitted assignment marks and instructor feedback, and tell me how I can improve.'
      : 'Give me practical tips for building clean GitHub & Live URL projects for my batch.',
  });

  return prompts;
}
