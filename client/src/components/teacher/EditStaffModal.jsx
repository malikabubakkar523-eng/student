import { useEffect, useState } from "react";
import { Save } from "lucide-react";
import { useCampus } from "../../context/CampusContext";
import { Modal, btnEmeraldClass, btnSecondaryClass, inputClass, labelClass } from "../ui/Primitives";

export function EditStaffModal({ member, onClose }) {
  const { updateStaffAdmin } = useCampus();
  const [fullName, setFullName] = useState("");
  const [title, setTitle] = useState("");
  const [staffRole, setStaffRole] = useState("co_instructor");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (member) {
      setFullName(member.fullName || "");
      setTitle(member.title || "");
      setStaffRole(member.staffRole || "co_instructor");
    }
  }, [member]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!member || !fullName.trim()) return;
    setSaving(true);
    try {
      await updateStaffAdmin({
        ...member,
        fullName: fullName.trim(),
        title: title.trim() || "Instructor",
        staffRole,
      });
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={Boolean(member)}
      onClose={onClose}
      title="Edit Staff & Admin"
      subtitle={member?.email || ""}
      maxWidth="max-w-md"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="es-name" className={labelClass}>
            Full Name *
          </label>
          <input
            id="es-name"
            type="text"
            required
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            className={inputClass}
          />
        </div>
        <div>
          <label htmlFor="es-title" className={labelClass}>
            Title / Role Label
          </label>
          <input
            id="es-title"
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className={inputClass}
          />
        </div>
        <div>
          <label htmlFor="es-role" className={labelClass}>
            Access Level
          </label>
          <select
            id="es-role"
            value={staffRole}
            onChange={(e) => setStaffRole(e.target.value)}
            className={inputClass}
          >
            <option value="admin">Full Admin</option>
            <option value="co_instructor">Co-Instructor</option>
            <option value="assistant">Teaching Assistant</option>
          </select>
        </div>
        <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#E5EEFA]">
          <button type="button" onClick={onClose} className={btnSecondaryClass}>
            Cancel
          </button>
          <button type="submit" disabled={saving} className={btnEmeraldClass}>
            <Save className="w-4 h-4" />
            {saving ? "Saving..." : "Save Changes"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
