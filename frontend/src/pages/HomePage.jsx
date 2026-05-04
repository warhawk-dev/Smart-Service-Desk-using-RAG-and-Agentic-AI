import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { searchFaqs, getDefaultFaqs } from "../api/faqApi";
import { searchKb } from "../api/kbApi";
import {
  MdBolt, MdSmartToy, MdListAlt, MdAttachFile, MdForum, MdLock,
  MdSearch, MdClose, MdAdd, MdRemove,
} from "react-icons/md";

// ============================================================
// NAVBAR
// ============================================================
function Navbar({ navigate }) {
  return (
    <nav className="sticky top-0 z-[100] bg-emerald-900 flex items-center justify-between px-10 h-[60px]">
      <span className="text-white font-bold text-base">Smart Service Desk</span>

      <div className="flex gap-8">
        {[
          { label: "Features", href: "#features" },
          { label: "FAQs",     href: "#faqs"     },
        ].map(({ label, href }) => (
          <a key={label} href={href} className="text-white/75 no-underline text-sm font-medium hover:text-white transition-colors">
            {label}
          </a>
        ))}
      </div>

      <button
        onClick={() => navigate("/login")}
        className="px-[18px] py-[7px] rounded-md text-sm font-semibold bg-emerald-300 text-emerald-900 border-none cursor-pointer"
      >
        Login
      </button>
    </nav>
  );
}

// ============================================================
// HERO
// ============================================================
function Hero({ navigate }) {
  const [query, setQuery]     = useState("");
  const [answer, setAnswer]   = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError]     = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!query.trim()) return;
    setLoading(true);
    setAnswer("");
    setError("");
    try {
      const res = await searchKb(query.trim());
      setAnswer(res.data?.answer || "I don't have specific information about that in the knowledge base.");
    } catch {
      setError("Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="bg-emerald-900 py-16 px-10">
      <div className="max-w-[1060px] mx-auto grid grid-cols-[1fr_460px] gap-12 items-start">

        {/* Copy */}
        <div>
          <h1 className="text-white text-[2.4rem] font-bold leading-tight mb-4">
            Smart Support,<br />
            <span className="text-emerald-300">Instantly Resolved</span>
          </h1>
          <p className="text-white/65 text-base leading-[1.75] mb-8 max-w-[440px]">
            Raise tickets, get AI-powered answers from your knowledge base,
            and connect with support agents — all from one place.
          </p>
          <div className="flex gap-10 mt-11">
            {[
              { value: "< 2 min", label: "First Response" },
              { value: "98%",     label: "Resolution Rate" },
              { value: "24 / 7",  label: "Availability" },
            ].map((stat) => (
              <div key={stat.label}>
                <div className="text-emerald-300 text-[1.4rem] font-bold">{stat.value}</div>
                <div className="text-white/45 text-xs mt-0.5">{stat.label}</div>
              </div>
            ))}
          </div>
        </div>

        {/* Ask-and-answer panel */}
        <div className="bg-white rounded-xl overflow-hidden border border-white/15">
          <div className="bg-emerald-900 px-5 py-3">
            <span className="text-white text-sm font-semibold">Ask Smart Assistant</span>
          </div>
          <div className="p-5">
            <form onSubmit={handleSubmit} className="flex gap-2">
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Ask anything about our services…"
                className="flex-1 px-3 py-2 rounded-md border border-gray-200 text-sm outline-none text-gray-900"
              />
              <button
                type="submit"
                disabled={loading || !query.trim()}
                className={`px-4 py-2 rounded-md border-none text-sm font-semibold text-white transition-colors ${
                  !loading && query.trim() ? "bg-emerald-900 cursor-pointer" : "bg-emerald-200 cursor-not-allowed"
                }`}
              >
                {loading ? "Asking…" : "Ask"}
              </button>
            </form>
            <div className="mt-4 h-[280px] overflow-y-auto">
              {answer && <div className="text-sm text-gray-900 leading-relaxed">{answer}</div>}
              {error && <div className="text-sm text-red-600">{error}</div>}
              {!answer && !error && <div className="text-sm text-gray-400">Your answer will appear here…</div>}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

// ============================================================
// FEATURES
// ============================================================
const FEATURES = [
  { Icon: MdBolt,       title: "Smart Ticket Routing",   desc: "AI classifies every ticket by category and priority so it reaches the right agent immediately." },
  { Icon: MdSmartToy,   title: "AI Knowledge Assistant", desc: "Searches your knowledge base in real time to give accurate, grounded answers." },
  { Icon: MdListAlt,    title: "FAQ Search",             desc: "Instant search across all frequently asked questions before raising a ticket." },
  { Icon: MdAttachFile, title: "File Attachments",       desc: "Attach screenshots or documents directly to tickets for full agent context." },
  { Icon: MdForum,      title: "Ticket Threads",         desc: "Full conversation history on every ticket between customers and agents." },
  { Icon: MdLock,       title: "Role-Based Access",      desc: "Separate dashboards for customers, agents, and admins with appropriate permissions." },
];

function Features() {
  return (
    <section id="features" className="bg-white py-[72px] px-10">
      <div className="max-w-[1060px] mx-auto">
        <SectionHeading label="Features" title="Everything in one place" />
        <div className="grid grid-cols-[repeat(auto-fit,minmax(280px,1fr))] mt-10 border border-gray-100 rounded-xl overflow-hidden">
          {FEATURES.map(({ Icon, title, desc }) => (
            <div key={title} className="p-6 bg-white border-r border-b border-gray-100">
              <Icon size={22} className="text-gray-800 mb-3 block" />
              <div className="font-semibold text-gray-900 text-sm mb-1.5">{title}</div>
              <div className="text-gray-600 text-xs leading-relaxed">{desc}</div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

// ============================================================
// FAQs SECTION
// ============================================================
function FAQsSection() {
  const [query, setQuery]       = useState("");
  const [results, setResults]   = useState([]);
  const [defaults, setDefaults] = useState([]);
  const [searched, setSearched] = useState(false);
  const [openIndex, setOpenIndex] = useState(null);

  useEffect(() => {
    getDefaultFaqs()
      .then((res) => setDefaults(res.data))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!query.trim()) { setResults([]); setSearched(false); setOpenIndex(null); return; }
    const timer = setTimeout(() => {
      searchFaqs(query.trim())
        .then((res) => { setResults(res.data); setSearched(true); setOpenIndex(null); })
        .catch(() => { setResults([]); setSearched(true); });
    }, 350);
    return () => clearTimeout(timer);
  }, [query]);

  const displayedFaqs = query.trim() ? results : defaults;

  return (
    <section id="faqs" className="bg-white py-[72px] px-10">
      <div className="max-w-[700px] mx-auto">
        <SectionHeading label="FAQs" title="Frequently asked questions" />

        {/* Search */}
        <div className="flex items-center border border-gray-100 rounded-lg bg-gray-50 mt-9 mb-6 overflow-hidden">
          <MdSearch size={18} className="text-gray-600 mx-3.5 shrink-0" />
          <input
            placeholder="Search questions…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="flex-1 py-3 border-none outline-none text-sm bg-transparent text-gray-900"
          />
          {query && (
            <button
              onClick={() => setQuery("")}
              className="px-3.5 bg-transparent border-none text-gray-600 cursor-pointer flex items-center"
            >
              <MdClose size={16} />
            </button>
          )}
        </div>

        {/* Results */}
        {displayedFaqs.length > 0 ? (
          <div>
            {displayedFaqs.map((faq, index) => (
              <div key={index} className="border-b border-gray-100">
                <button
                  onClick={() => setOpenIndex(openIndex === index ? null : index)}
                  className="w-full flex justify-between items-center py-4 bg-transparent border-none cursor-pointer text-left gap-4"
                >
                  <span className="font-semibold text-gray-900 text-sm">{faq.question}</span>
                  <span className="text-gray-800 shrink-0 flex">
                    {openIndex === index ? <MdRemove size={18} /> : <MdAdd size={18} />}
                  </span>
                </button>
                {openIndex === index && (
                  <div className="pb-4">
                    <p className="m-0 text-gray-600 text-sm leading-[1.7]">{faq.answer}</p>
                  </div>
                )}
              </div>
            ))}
          </div>
        ) : searched ? (
          <p className="text-gray-600 text-sm text-center py-6">
            No matching FAQs found. Try different keywords.
          </p>
        ) : null}
      </div>
    </section>
  );
}

// ============================================================
// CTA BANNER
// ============================================================
function CTABanner({ navigate }) {
  return (
    <section className="bg-emerald-900 py-16 px-10 text-center">
      <h2 className="text-white text-[1.8rem] font-bold mb-3">Still need help?</h2>
      <p className="text-white/60 text-base mx-auto mb-7 max-w-[420px] leading-[1.7]">
        Submit a ticket and a support agent will respond quickly.
      </p>
      <button
        onClick={() => navigate("/login?next=/customer/tickets/new")}
        className="px-7 py-[11px] rounded-lg font-bold bg-emerald-300 text-emerald-900 border-none cursor-pointer text-sm"
      >
        Login to Submit a Ticket
      </button>
    </section>
  );
}

// ============================================================
// FOOTER
// ============================================================
function Footer() {
  return (
    <footer className="bg-[#111] py-7 px-10 flex items-center justify-between flex-wrap gap-3">
      <span className="text-white/40 text-xs">
        Smart Service Desk &copy; {new Date().getFullYear()}
      </span>
      <div className="flex gap-6">
        {["Privacy Policy", "Terms of Service", "Contact Us"].map((link) => (
          <span key={link} className="text-white/35 text-[0.8rem] cursor-pointer">{link}</span>
        ))}
      </div>
    </footer>
  );
}

// ============================================================
// SECTION HEADING
// ============================================================
function SectionHeading({ label, title }) {
  return (
    <div className="text-center mb-1">
      <div className="text-gray-600 text-xs font-semibold tracking-[0.1em] uppercase mb-2">{label}</div>
      <h2 className="text-gray-900 text-[1.7rem] font-bold m-0">{title}</h2>
    </div>
  );
}

// ============================================================
// PAGE ROOT
// ============================================================
export default function HomePage() {
  const navigate = useNavigate();

  return (
    <div className="m-0 bg-white">
      <Navbar navigate={navigate} />
      <Hero navigate={navigate} />
      <Features />
      <FAQsSection />
      <CTABanner navigate={navigate} />
      <Footer />
    </div>
  );
}
