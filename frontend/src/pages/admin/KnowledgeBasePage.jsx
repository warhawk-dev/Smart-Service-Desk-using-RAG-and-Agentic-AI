import { useEffect, useState } from "react";
import Sidebar from "../../components/common/Sidebar";
import { getKbDocs, uploadKbDoc, toggleKbDoc } from "../../api/adminApi";
import { toast } from "sonner";
import { MdMenuBook, MdUploadFile, MdAttachFile, MdToggleOn, MdToggleOff } from "react-icons/md";

export default function KnowledgeBasePage() {
  const [docs, setDocs]           = useState([]);
  const [title, setTitle]         = useState("");
  const [category, setCategory]   = useState("IT");
  const [file, setFile]           = useState(null);
  const [errors, setErrors]       = useState({});
  const [uploading, setUploading] = useState(false);

  const loadDocs = () => getKbDocs().then((res) => setDocs(res.data));
  useEffect(() => { loadDocs(); }, []);

  const validate = () => {
    const errs = {};
    if (!title.trim())  errs.title = "Title is required.";
    if (!file)          errs.file  = "Please select a PDF or TXT file.";
    else if (!/\.(pdf|txt)$/i.test(file.name)) errs.file = "Only PDF and TXT files are allowed.";
    return errs;
  };

  const handleUpload = async (e) => {
    e.preventDefault();
    const errs = validate();
    if (Object.keys(errs).length) { setErrors(errs); return; }
    setErrors({});
    setUploading(true);
    const form = new FormData();
    form.append("title", title.trim());
    form.append("category", category);
    form.append("file", file);
    try {
      await uploadKbDoc(form);
      toast.success("Document uploaded and indexed successfully.");
      setTitle(""); setCategory("IT"); setFile(null);
      const fileInput = document.getElementById("kb-file-input");
      if (fileInput) fileInput.value = "";
      loadDocs();
    } catch (err) {
      toast.error(err.response?.data?.detail || "Upload failed. Please try again.");
    } finally {
      setUploading(false);
    }
  };

  const handleToggle = async (kbId) => {
    const doc = docs.find((doc) => doc.kb_id === kbId);
    try {
      await toggleKbDoc(kbId);
      loadDocs();
      toast.success(`"${doc?.title}" ${doc?.is_active ? "disabled" : "enabled"}.`);
    } catch (err) {
      toast.error(err.response?.data?.detail || "Failed to update document status.");
    }
  };

  const inputCls = (hasError) =>
    `w-full px-3 py-2.5 text-sm border rounded-lg outline-none bg-white ${hasError ? "border-red-300" : "border-gray-200 focus:border-gray-400"}`;

  return (
    <div className="layout">
      <Sidebar />
      <div className="main-content">
        <div className="page-header">
          <h1><MdMenuBook size={22} className="text-gray-800" /> Knowledge Base</h1>
        </div>

        <div className="grid grid-cols-[380px_1fr] gap-6 items-start">

          {/* Left: sticky upload form */}
          <div className="card p-8 sticky top-8">
            <h3 className="text-lg font-bold text-gray-900 pb-4 mb-6 border-b border-gray-100">
              Upload Document
            </h3>

            <form onSubmit={handleUpload} noValidate>
              <div className="form-group">
                <label>Title</label>
                <input
                  value={title}
                  onChange={(e) => { setTitle(e.target.value); setErrors({ ...errors, title: "" }); }}
                  placeholder="Document title"
                  className={inputCls(errors.title)}
                />
                {errors.title && <p className="error-msg">{errors.title}</p>}
              </div>

              <div className="form-group">
                <label>Category</label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className={inputCls(false) + " cursor-pointer"}
                >
                  <option>IT</option>
                  <option>HR</option>
                  <option>Facilities</option>
                </select>
              </div>

              <div className="form-group">
                <label className="flex items-center gap-1.5">
                  <MdAttachFile size={14} className="text-gray-500" /> File (PDF or TXT)
                </label>
                <input
                  id="kb-file-input"
                  type="file"
                  accept=".pdf,.txt"
                  onChange={(e) => { setFile(e.target.files[0] || null); setErrors({ ...errors, file: "" }); }}
                  className={`w-full py-2.5 px-3 text-sm rounded-lg border bg-white ${errors.file ? "border-red-300" : "border-gray-200"}`}
                />
                {file && !errors.file && (
                  <span className="text-xs text-gray-600 mt-1">Selected: {file.name}</span>
                )}
                {errors.file && <p className="error-msg">{errors.file}</p>}
              </div>

              <button className="btn btn-primary w-full justify-center py-2.5 mt-2" type="submit" disabled={uploading}>
                <MdUploadFile size={16} /> {uploading ? "Uploading & Indexing…" : "Upload Document"}
              </button>
            </form>
          </div>

          {/* Right: scrollable documents list */}
          <div className="card p-8 max-h-[calc(100vh-130px)] overflow-y-auto">
            <h3 className="text-lg font-bold text-gray-900 pb-4 mb-5 border-b border-gray-100">
              Uploaded Documents
            </h3>

            <table>
              <thead>
                <tr><th>Title</th><th>Category</th><th>File</th><th>Status</th><th>Action</th></tr>
              </thead>
              <tbody>
                {docs.map((doc) => (
                  <tr key={doc.kb_id}>
                    <td className="font-medium">{doc.title}</td>
                    <td>
                      <span className="badge bg-gray-100 text-gray-700 border border-gray-200">
                        {doc.category}
                      </span>
                    </td>
                    <td className="text-xs text-gray-600">{doc.file_name}</td>
                    <td>
                      <span className={`badge ${doc.is_active ? "badge-closed" : "badge-high"}`}>
                        {doc.is_active ? "Active" : "Inactive"}
                      </span>
                    </td>
                    <td>
                      <button
                        className={`btn ${doc.is_active ? "btn-danger" : "btn-success"} py-1 px-3 text-xs gap-1`}
                        onClick={() => handleToggle(doc.kb_id)}
                      >
                        {doc.is_active ? <MdToggleOff size={14} /> : <MdToggleOn size={14} />}
                        {doc.is_active ? "Disable" : "Enable"}
                      </button>
                    </td>
                  </tr>
                ))}
                {docs.length === 0 && (
                  <tr><td colSpan={5} className="text-center text-gray-500 py-12">No documents uploaded yet.</td></tr>
                )}
              </tbody>
            </table>
          </div>

        </div>
      </div>
    </div>
  );
}
