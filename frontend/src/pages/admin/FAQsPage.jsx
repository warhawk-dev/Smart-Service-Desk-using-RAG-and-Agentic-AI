import { useEffect, useState } from "react";
import Sidebar from "../../components/common/Sidebar";
import { getFaqs, createFaq, updateFaq, toggleFaq } from "../../api/adminApi";
import { toast } from "sonner";
import { MdQuestionAnswer, MdEdit, MdToggleOn, MdToggleOff, MdClose, MdSave } from "react-icons/md";

export default function FAQsPage() {
  const [faqs, setFaqs]               = useState([]);
  const [form, setForm]               = useState({ question: "", answer: "" });
  const [addErrors, setAddErrors]     = useState({});
  const [inlineEdit, setInlineEdit]   = useState({ id: null, question: "", answer: "" });
  const [inlineErrors, setInlineErrors] = useState({});

  const loadFaqs = () => getFaqs().then((res) => setFaqs(res.data));
  useEffect(() => { loadFaqs(); }, []);

  const validateFaq = (question, answer) => {
    const errs = {};
    if (!question.trim())                errs.question = "Question is required.";
    else if (question.trim().length < 5) errs.question = "Question must be at least 5 characters.";
    if (!answer.trim())                  errs.answer   = "Answer is required.";
    else if (answer.trim().length < 5)   errs.answer   = "Answer must be at least 5 characters.";
    return errs;
  };

  const handleAdd = async (e) => {
    e.preventDefault();
    const errs = validateFaq(form.question, form.answer);
    if (Object.keys(errs).length) { setAddErrors(errs); return; }
    setAddErrors({});
    try {
      await createFaq(form.question, form.answer);
      toast.success("FAQ created successfully.");
      setForm({ question: "", answer: "" });
      loadFaqs();
    } catch (err) {
      toast.error(err.response?.data?.detail || "Failed to create FAQ.");
    }
  };

  const startInlineEdit = (faq) => {
    setInlineEdit({ id: faq.faqs_id, question: faq.question, answer: faq.answer });
    setInlineErrors({});
  };

  const cancelInlineEdit = () => {
    setInlineEdit({ id: null, question: "", answer: "" });
    setInlineErrors({});
  };

  const saveInlineEdit = async (faqId) => {
    const errs = validateFaq(inlineEdit.question, inlineEdit.answer);
    if (Object.keys(errs).length) { setInlineErrors(errs); return; }
    setInlineErrors({});
    try {
      await updateFaq(faqId, inlineEdit.question, inlineEdit.answer);
      toast.success("FAQ updated successfully.");
      cancelInlineEdit();
      loadFaqs();
    } catch (err) {
      toast.error(err.response?.data?.detail || "Failed to update FAQ.");
    }
  };

  const handleToggle = async (faqId) => {
    const faq = faqs.find((faq) => faq.faqs_id === faqId);
    try {
      await toggleFaq(faqId);
      loadFaqs();
      toast.success(`"${faq?.question?.slice(0, 40) || "FAQ"}" ${faq?.is_active ? "disabled" : "enabled"}.`);
    } catch (err) {
      toast.error(err.response?.data?.detail || "Failed to update FAQ status.");
    }
  };

  const inputCls = (hasError) =>
    `w-full px-3 py-2.5 text-sm border rounded-lg outline-none bg-white ${hasError ? "border-red-300" : "border-gray-200 focus:border-gray-400"}`;

  return (
    <div className="layout">
      <Sidebar />
      <div className="main-content">
        <div className="page-header">
          <h1><MdQuestionAnswer size={22} className="text-gray-800" /> FAQs</h1>
        </div>

        <div className="grid grid-cols-[400px_1fr] gap-6 items-start">

          {/* Left: sticky Add FAQ form */}
          <div className="card p-8 sticky top-8">
            <h3 className="text-lg font-bold text-gray-900 pb-4 mb-6 border-b border-gray-100">
              Add FAQ
            </h3>

            <form onSubmit={handleAdd} noValidate>
              <div className="form-group">
                <label>Question</label>
                <input
                  value={form.question}
                  onChange={(e) => { setForm({ ...form, question: e.target.value }); setAddErrors({ ...addErrors, question: "" }); }}
                  placeholder="Enter the question"
                  className={inputCls(addErrors.question)}
                />
                {addErrors.question && <p className="error-msg">{addErrors.question}</p>}
              </div>

              <div className="form-group">
                <label>Answer</label>
                <textarea
                  value={form.answer}
                  onChange={(e) => { setForm({ ...form, answer: e.target.value }); setAddErrors({ ...addErrors, answer: "" }); }}
                  placeholder="Enter the answer"
                  rows={6}
                  className={inputCls(addErrors.answer) + " resize-none"}
                />
                {addErrors.answer && <p className="error-msg">{addErrors.answer}</p>}
              </div>

              <button className="btn btn-primary w-full justify-center py-2.5 mt-2" type="submit">
                Add FAQ
              </button>
            </form>
          </div>

          {/* Right: scrollable FAQ listing with inline edit */}
          <div className="card p-8 max-h-[calc(100vh-130px)] overflow-y-auto">
            <h3 className="text-lg font-bold text-gray-900 pb-4 mb-5 border-b border-gray-100">
              All FAQs
            </h3>

            {faqs.length === 0 && <p className="info-msg">No FAQs yet. Add one using the form.</p>}

            {faqs.map((faq) => {
              const isEditing = inlineEdit.id === faq.faqs_id;
              return (
                <div
                  key={faq.faqs_id}
                  className={`p-4 mb-2 rounded-xl border transition-colors ${
                    isEditing ? "border-green-300 bg-green-50" : "border-gray-100 bg-white"
                  }`}
                >
                  {isEditing ? (
                    <div>
                      <div className="mb-3">
                        <label className="block text-xs font-semibold text-gray-600 mb-1">Question</label>
                        <input
                          value={inlineEdit.question}
                          onChange={(e) => { setInlineEdit({ ...inlineEdit, question: e.target.value }); setInlineErrors({ ...inlineErrors, question: "" }); }}
                          autoFocus
                          className={inputCls(inlineErrors.question)}
                        />
                        {inlineErrors.question && <p className="error-msg">{inlineErrors.question}</p>}
                      </div>

                      <div className="mb-3">
                        <label className="block text-xs font-semibold text-gray-600 mb-1">Answer</label>
                        <textarea
                          value={inlineEdit.answer}
                          onChange={(e) => { setInlineEdit({ ...inlineEdit, answer: e.target.value }); setInlineErrors({ ...inlineErrors, answer: "" }); }}
                          rows={3}
                          className={inputCls(inlineErrors.answer) + " resize-none"}
                        />
                        {inlineErrors.answer && <p className="error-msg">{inlineErrors.answer}</p>}
                      </div>

                      <div className="flex items-center gap-2 mt-2">
                        <button className="btn btn-primary py-1 px-3 text-xs" onClick={() => saveInlineEdit(faq.faqs_id)}>
                          <MdSave size={13} /> Save
                        </button>
                        <button className="btn btn-outline py-1 px-3 text-xs" onClick={cancelInlineEdit}>
                          <MdClose size={13} /> Cancel
                        </button>
                        <span className={`badge ml-auto ${faq.is_active ? "badge-closed" : "badge-high"}`}>
                          {faq.is_active ? "Active" : "Inactive"}
                        </span>
                      </div>
                    </div>
                  ) : (
                    <div className="flex justify-between items-start">
                      <div className="flex-1">
                        <p className="font-semibold text-sm text-gray-900 mb-1">Q: {faq.question}</p>
                        <p className="text-sm text-gray-600 leading-relaxed">A: {faq.answer}</p>
                      </div>
                      <div className="flex items-center gap-1.5 ml-4 shrink-0">
                        <span className={`badge ${faq.is_active ? "badge-closed" : "badge-high"}`}>
                          {faq.is_active ? "Active" : "Inactive"}
                        </span>
                        <button className="btn btn-outline py-1 px-2.5 text-xs" onClick={() => startInlineEdit(faq)}>
                          <MdEdit size={13} /> Edit
                        </button>
                        <button
                          className={`btn ${faq.is_active ? "btn-danger" : "btn-success"} py-1 px-2.5 text-xs`}
                          onClick={() => handleToggle(faq.faqs_id)}
                        >
                          {faq.is_active ? <MdToggleOff size={13} /> : <MdToggleOn size={13} />}
                          {faq.is_active ? "Disable" : "Enable"}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

        </div>
      </div>
    </div>
  );
}
