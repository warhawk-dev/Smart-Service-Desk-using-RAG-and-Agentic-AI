import { useState } from "react";
import { useNavigate } from "react-router-dom";
import Sidebar from "../../components/common/Sidebar";
import { createTicket } from "../../api/ticketApi";
import { toast } from "sonner";
import {
  MdConfirmationNumber, MdAttachFile, MdSend,
  MdSmartToy, MdSupportAgent, MdCheckCircle, MdLightbulb, MdEdit,
} from "react-icons/md";

const STEPS = [
  { Icon: MdSmartToy,    colorCls: "text-green-600",  bgCls: "bg-green-50",  title: "AI Classification", desc: "Your ticket is instantly categorised (IT, HR, or Facilities) and assigned a priority level." },
  { Icon: MdSupportAgent, colorCls: "text-blue-600",  bgCls: "bg-blue-50",   title: "Agent Assignment",  desc: "The ticket is routed to the right support queue for a qualified agent to pick up." },
  { Icon: MdCheckCircle, colorCls: "text-amber-500",  bgCls: "bg-amber-50",  title: "Resolution",        desc: "An agent replies via the ticket thread. You'll see updates in My Tickets." },
];

const TIPS = [
  'Use a clear, specific subject — e.g. "VPN disconnects every 30 minutes".',
  "Describe what you expected vs. what actually happened.",
  "Mention any error messages or codes you saw.",
  "Attach a screenshot or log file if it helps explain the issue.",
];

export default function CreateTicketPage() {
  const [subject, setSubject]         = useState("");
  const [description, setDescription] = useState("");
  const [file, setFile]               = useState(null);
  const [fileError, setFileError]     = useState("");
  const [loading, setLoading]         = useState(false);
  const navigate  = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!subject.trim() || !description.trim()) {
      toast.error("Subject and description are required.");
      return;
    }
    setLoading(true);
    const form = new FormData();
    form.append("subject", subject.trim());
    form.append("description", description.trim());
    if (file) form.append("file", file);

    try {
      const res = await createTicket(form);
      const { ticket_id, agent_assigned, department } = res.data;
      if (!agent_assigned) {
        const dept = department ? ` in the ${department} department` : "";
        navigate(`/customer/tickets/${ticket_id}`, { state: { noAgent: true, dept } });
      } else {
        navigate(`/customer/tickets/${ticket_id}`);
      }
    } catch (err) {
      toast.error(err.response?.data?.detail || "Failed to create ticket.");
    } finally {
      setLoading(false);
    }
  };

  const clearFile = (e) => {
    e.preventDefault();
    setFile(null);
  };

  return (
    <div className="layout">
      <Sidebar />
      <div className="main-content">

        <div className="page-header">
          <h1><MdConfirmationNumber size={22} className="text-gray-800" /> New Support Ticket</h1>
        </div>

        <div className="grid grid-cols-[1fr_320px] gap-6 items-start">

          {/* Left: form card */}
          <div className="card p-7">
            <h3 className="flex items-center gap-2 text-lg font-bold text-gray-900 pb-4 mb-6 border-b border-gray-100">
              <MdEdit size={18} className="text-gray-800" /> Ticket Details
            </h3>

            <form onSubmit={handleSubmit}>
              <div className="form-group">
                <label>Subject <span className="text-red-500">*</span></label>
                <input
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder="Brief summary of the issue"
                  maxLength={200}
                  required
                />
                <span className="text-xs text-gray-500 self-end">{subject.length} / 200</span>
              </div>

              <div className="form-group">
                <label>Description <span className="text-red-500">*</span></label>
                <textarea
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Describe the issue in detail — include what happened, what you expected, and any error messages."
                  rows={7}
                  required
                />
                <span className="text-xs text-gray-500 self-end">{description.length} chars</span>
              </div>

              {/* File attachment */}
              <div className="form-group">
                <label className="flex items-center gap-1.5">
                  <MdAttachFile size={14} className="text-gray-500" /> Attachment
                  <span className="font-normal text-gray-500">(PDF or TXT, optional)</span>
                </label>

                {!file ? (
                  <>
                    <input
                      type="file"
                      id="file-upload"
                      accept=".pdf,.txt"
                      onChange={(e) => {
                        const chosen = e.target.files[0] || null;
                        if (chosen && chosen.size > 5 * 1024 * 1024) {
                          setFileError("File size exceeds 5 MB limit. Please choose a smaller file.");
                          e.target.value = "";
                        } else {
                          setFileError("");
                          setFile(chosen);
                        }
                      }}
                      className="hidden"
                    />
                    <label
                      htmlFor="file-upload"
                      className="flex flex-col items-center gap-1.5 py-5 px-4 border-2 border-dashed border-gray-200 rounded-xl bg-gray-50 cursor-pointer hover:border-gray-400 hover:bg-gray-100 transition-colors"
                    >
                      <MdAttachFile size={22} className="text-gray-400" />
                      <span className="text-sm font-semibold text-gray-900">Click to attach a file</span>
                      <span className="text-xs text-gray-500">PDF or TXT, max 5 MB</span>
                    </label>
                  </>
                ) : (
                  <div className="flex items-center justify-between px-4 py-3 border border-green-200 rounded-xl bg-green-50">
                    <div className="flex items-center gap-2">
                      <MdAttachFile size={18} className="text-green-600" />
                      <div>
                        <div className="text-sm font-semibold text-green-700">{file.name}</div>
                        <div className="text-xs text-gray-500">
                          {(file.size / 1024).toFixed(1)} KB · {file.name.split(".").pop().toUpperCase()}
                        </div>
                      </div>
                    </div>
                    <button
                      onClick={clearFile}
                      className="bg-transparent border-none cursor-pointer text-xs text-red-500 px-2 py-1"
                    >
                      Remove
                    </button>
                  </div>
                )}
              </div>

              {fileError && <p className="error-msg mb-2">{fileError}</p>}

              <div className="flex gap-3 pt-2 border-t border-gray-100 mt-2">
                <button type="submit" className="btn btn-primary" disabled={loading}>
                  <MdSend size={15} /> {loading ? "Submitting…" : "Submit Ticket"}
                </button>
              </div>
            </form>
          </div>

          {/* Right: info panels */}
          <div className="flex flex-col gap-4">

            <div className="card p-6">
              <h3 className="text-base font-bold text-gray-900 pb-4 mb-4 border-b border-gray-100">
                What happens next?
              </h3>
              <div className="flex flex-col gap-4">
                {STEPS.map(({ Icon, colorCls, bgCls, title, desc }, index) => (
                  <div key={title} className="flex gap-3">
                    <div className={`w-9 h-9 rounded-full shrink-0 ${bgCls} flex items-center justify-center`}>
                      <Icon size={17} className={colorCls} />
                    </div>
                    <div>
                      <div className="flex items-center gap-1.5 mb-0.5">
                        <span className="text-xs font-bold text-gray-600 bg-gray-100 border border-gray-200 rounded px-1.5 py-px">
                          Step {index + 1}
                        </span>
                        <span className="text-sm font-semibold text-gray-900">{title}</span>
                      </div>
                      <p className="m-0 text-xs text-gray-600 leading-snug">{desc}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="card p-6">
              <h3 className="flex items-center gap-2 text-base font-bold text-gray-900 pb-4 mb-4 border-b border-gray-100">
                <MdLightbulb size={16} className="text-amber-500" /> Tips for faster resolution
              </h3>
              <ul className="m-0 pl-4 flex flex-col gap-2">
                {TIPS.map((tip) => (
                  <li key={tip} className="text-xs text-gray-600 leading-snug">{tip}</li>
                ))}
              </ul>
            </div>

          </div>
        </div>
      </div>
    </div>
  );
}
