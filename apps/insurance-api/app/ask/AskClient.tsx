"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { useSearchParams } from "next/navigation";
import Image from "next/image";

interface Provider {
  name: string;
  specialty: string;
  degree: string;
  rating: number;
  reviewCount: number;
  distance: string;
  nextAvailable: string;
  image: string;
  availability: Array<{
    day: string;
    date: string;
    available: boolean;
    count?: number;
  }>;
}

interface Source {
  label: string;
  url?: string | null;
  excerpt?: string | null;
}

interface Message {
  id: string;
  role: "user" | "assistant";
  content: string;
  providers?: Provider[];
  sources?: Source[];
  providerLink?: string;
}

// West Virginia Plan Options (organized by category)
const INSURANCE_PLANS: Record<string, string[]> = {
  "PEIA (State Employees)": [
    "PEIA - Plan A (State Employees)",
    "PEIA - Plan B (State Employees)",
    "PEIA - Plan C (State Employees)",
  ],
  "Medicaid": [
    "Aetna Better Health - Medicaid",
    "Wellpoint - Medicaid",
    "The Health Plan - Medicaid (Mountain Health Trust)",
    "Highmark Health Options - Medicaid",
    "WV Medicaid - Fee For Service (Green Card)",
    "Mountain Health Promise (Foster/Specialized)",
  ],
  "CHIP (Kids)": [
    "WV CHIP - Gold/Blue (Kids)",
  ],
  "Marketplace (ACA)": [
    "Highmark BCBS - Marketplace (ACA) - Gold",
    "Highmark BCBS - Marketplace (ACA) - Silver",
    "Highmark BCBS - Marketplace (ACA) - Bronze",
    "Highmark BCBS - Marketplace (ACA) - HSA",
    "CareSource - Marketplace (ACA) - Gold",
    "CareSource - Marketplace (ACA) - Silver",
    "CareSource - Marketplace (ACA) - Bronze",
  ],
  "Employer Plans": [
    "Highmark BCBS - Employer Plan (Auth & Medical Necessity)",
    "Highmark BCBS - Employer Plan (Billing & Payment)",
    "UnitedHealthcare - Employer Plan (Job)",
    "Cigna - Employer Plan (Job)",
    "Aetna - Employer Plan (Job)",
    "The Health Plan - Employer (Commercial)",
    "The Health Plan - Individual (Off-Exchange)",
    "Peak Health - Employee Plan (Commercial)",
  ],
  "Medicare": [
    "Original Medicare (Red/White/Blue Card)",
    "Humana - Medicare Advantage (Gold Plus)",
    "Humana - PEIA (Retired Teachers)",
    "Peak Health - Medicare Advantage (Standard)",
    "UnitedHealthcare - Medicare Advantage (AARP)",
    "Aetna - Medicare Advantage (Eagle/Premier)",
    "Highmark - Medicare Advantage (Freedom Blue)",
  ],
  "Military": [
    "Tricare East - Military/Vets",
  ],
};

// Map category::plan to backend planLabel for WV plans
const PLAN_ID_LOOKUP: Record<string, string> = {
  // PEIA
  "peia (state employees)::peia - plan a (state employees)": "PEIA - Plan A (State Employees)",
  "peia (state employees)::peia - plan b (state employees)": "PEIA - Plan B (State Employees)",
  "peia (state employees)::peia - plan c (state employees)": "PEIA - Plan C (State Employees)",
  // Medicaid
  "medicaid::aetna better health - medicaid": "Aetna Better Health - Medicaid",
  "medicaid::wellpoint - medicaid": "Wellpoint - Medicaid",
  "medicaid::the health plan - medicaid (mountain health trust)": "The Health Plan - Medicaid (Mountain Health Trust)",
  "medicaid::highmark health options - medicaid": "Highmark Health Options - Medicaid",
  "medicaid::wv medicaid - fee for service (green card)": "WV Medicaid - Fee For Service (Green Card)",
  "medicaid::mountain health promise (foster/specialized)": "Mountain Health Promise (Foster/Specialized)",
  // CHIP
  "chip (kids)::wv chip - gold/blue (kids)": "WV CHIP - Gold/Blue (Kids)",
  // Marketplace ACA
  "marketplace (aca)::highmark bcbs - marketplace (aca) - gold": "Highmark BCBS - Marketplace (ACA) - Gold",
  "marketplace (aca)::highmark bcbs - marketplace (aca) - silver": "Highmark BCBS - Marketplace (ACA) - Silver",
  "marketplace (aca)::highmark bcbs - marketplace (aca) - bronze": "Highmark BCBS - Marketplace (ACA) - Bronze",
  "marketplace (aca)::highmark bcbs - marketplace (aca) - hsa": "Highmark BCBS - Marketplace (ACA) - HSA",
  "marketplace (aca)::caresource - marketplace (aca) - gold": "CareSource - Marketplace (ACA) - Gold",
  "marketplace (aca)::caresource - marketplace (aca) - silver": "CareSource - Marketplace (ACA) - Silver",
  "marketplace (aca)::caresource - marketplace (aca) - bronze": "CareSource - Marketplace (ACA) - Bronze",
  // Employer
  "employer plans::highmark bcbs - employer plan (auth & medical necessity)": "Highmark BCBS - Employer Plan (Auth & Medical Necessity)",
  "employer plans::highmark bcbs - employer plan (billing & payment)": "Highmark BCBS - Employer Plan (Billing & Payment)",
  "employer plans::unitedhealthcare - employer plan (job)": "UnitedHealthcare - Employer Plan (Job)",
  "employer plans::cigna - employer plan (job)": "Cigna - Employer Plan (Job)",
  "employer plans::aetna - employer plan (job)": "Aetna - Employer Plan (Job)",
  "employer plans::the health plan - employer (commercial)": "The Health Plan - Employer (Commercial)",
  "employer plans::the health plan - individual (off-exchange)": "The Health Plan - Individual (Off-Exchange)",
  "employer plans::peak health - employee plan (commercial)": "Peak Health - Employee Plan (Commercial)",
  // Medicare
  "medicare::original medicare (red/white/blue card)": "Original Medicare (Red/White/Blue Card)",
  "medicare::humana - medicare advantage (gold plus)": "Humana - Medicare Advantage (Gold Plus)",
  "medicare::humana - peia (retired teachers)": "Humana - PEIA (Retired Teachers)",
  "medicare::peak health - medicare advantage (standard)": "Peak Health - Medicare Advantage (Standard)",
  "medicare::unitedhealthcare - medicare advantage (aarp)": "UnitedHealthcare - Medicare Advantage (AARP)",
  "medicare::aetna - medicare advantage (eagle/premier)": "Aetna - Medicare Advantage (Eagle/Premier)",
  "medicare::highmark - medicare advantage (freedom blue)": "Highmark - Medicare Advantage (Freedom Blue)",
  // Military
  "military::tricare east - military/vets": "Tricare East - Military/Vets",
};

const shouldSuggestProviders = (text: string) => {
  const normalized = text.toLowerCase();
  return /doctor|specialist|appointment|provider|clinic|visit|care|dermatolog|primary care|pcp/.test(normalized);
};

const DEMO_PROVIDER_PREVIEWS: Provider[] = [
  {
    name: "Dr. Jyotsna Vincent",
    specialty: "Dermatologist",
    degree: "MD",
    rating: 5,
    reviewCount: 39,
    distance: "5 mi",
    nextAvailable: "Thu • 6 appointments",
    image: "/drbrody.png",
    availability: [
      { day: "Wed", date: "Oct 29", available: false },
      { day: "Thu", date: "Oct 30", available: true, count: 6 },
      { day: "Fri", date: "Oct 31", available: false },
      { day: "Mon", date: "Nov 3", available: true, count: 4 },
      { day: "Tue", date: "Nov 4", available: true, count: 6 },
    ],
  },
  {
    name: "Dr. Pardeep Taunk",
    specialty: "Dermatologist",
    degree: "MD",
    rating: 4.9,
    reviewCount: 58,
    distance: "5 mi",
    nextAvailable: "Fri • 5 appointments",
    image: "/dralex.png",
    availability: [
      { day: "Wed", date: "Oct 29", available: false },
      { day: "Thu", date: "Oct 30", available: false },
      { day: "Fri", date: "Oct 31", available: true, count: 5 },
      { day: "Mon", date: "Nov 3", available: true, count: 7 },
      { day: "Tue", date: "Nov 4", available: true, count: 3 },
    ],
  },
];

const truncate = (value: string, length = 260) => {
  if (value.length <= length) return value;
  return `${value.slice(0, length - 1)}…`;
};

export default function AskPage() {
  const searchParams = useSearchParams();
  const [insurance, setInsurance] = useState("");
  const [plan, setPlan] = useState("");
  const [zip, setZip] = useState("");
  const [messages, setMessages] = useState<Message[]>([]);
  const [currentInput, setCurrentInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [hasStarted, setHasStarted] = useState(false);
  const [isTransitioning, setIsTransitioning] = useState(false);
  const [showPlanWarning, setShowPlanWarning] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const hasAutostartedRef = useRef(false);

  // Get available plans based on selected insurance
  const availablePlans = insurance ? INSURANCE_PLANS[insurance] || [] : [];
  const selectedPlanKey = `${insurance.trim().toLowerCase()}::${plan.trim().toLowerCase()}`;
  const planIsSupported = Boolean(PLAN_ID_LOOKUP[selectedPlanKey]);

  // Reset plan when insurance changes
  useEffect(() => {
    setPlan("");
    setShowPlanWarning(false);
  }, [insurance]);

  // Handle plan field click when insurance not selected
  const handlePlanClick = () => {
    if (!insurance) {
      setShowPlanWarning(true);
      setTimeout(() => setShowPlanWarning(false), 3000);
    }
  };

  // Pre-fill from URL params
  useEffect(() => {
    const insuranceParam = searchParams.get("insurance");
    const planParam = searchParams.get("plan");
    const zipParam = searchParams.get("zip");
    const questionParam = searchParams.get("question");

    if (insuranceParam) setInsurance(insuranceParam);
    if (planParam) setPlan(planParam);
    if (zipParam) setZip(zipParam);
    if (questionParam) setCurrentInput(questionParam);
  }, [searchParams]);

  // Auto-scroll to bottom
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const submitQuestion = useCallback(
    async (questionText: string) => {
      const trimmedQuestion = questionText.trim();
      if (!trimmedQuestion) return;

      const userMessage: Message = {
        id: Date.now().toString(),
        role: "user",
        content: trimmedQuestion,
      };

      setMessages((prev) => [...prev, userMessage]);
      setCurrentInput("");

      const normalizedInsurance = insurance.trim().toLowerCase();
      const normalizedPlan = plan.trim().toLowerCase();
      const planKey = `${normalizedInsurance}::${normalizedPlan}`;
      const planIdValue = normalizedInsurance && normalizedPlan ? PLAN_ID_LOOKUP[planKey] : undefined;

      if (!planIdValue) {
        const assistantMessage: Message = {
          id: (Date.now() + 1).toString(),
          role: "assistant",
          content:
            "I don't recognize that plan. Please select a plan from the dropdown to continue. All West Virginia plans are fully indexed and ready to answer your questions.",
        };
        setMessages((prev) => [...prev, assistantMessage]);
        return;
      }

      const headers: Record<string, string> = { "Content-Type": "application/json" };
      if (process.env.NEXT_PUBLIC_RAG_DISABLE_DB === "1") headers["x-rag-disable-db"] = "1";
      if (process.env.NEXT_PUBLIC_RAG_DISABLE_SEARCH === "1") headers["x-rag-disable-search"] = "1";
      if (process.env.NEXT_PUBLIC_RAG_DISABLE_OPENAI === "1") headers["x-rag-disable-openai"] = "1";

      setIsLoading(true);

      try {
        const response = await fetch("/api/query", {
          method: "POST",
          headers,
          body: JSON.stringify({
            planLabel: planIdValue, // planIdValue now contains the plan label string
            question: trimmedQuestion,
          }),
        });

        let payload: any = null;
        try {
          payload = await response.json();
        } catch (jsonErr) {
          if (!response.ok) {
            throw new Error(`Request failed with status ${response.status}`);
          }
        }

        if (!response.ok) {
          throw new Error(payload?.error || `Request failed with status ${response.status}`);
        }

        if (process.env.NODE_ENV !== "production") {
          // eslint-disable-next-line no-console
          console.debug("/api/query response", payload);
        }

        const answerText = (payload?.answer ?? "").trim();
        const resolvedAnswer = answerText || "I couldn't find plan-specific info yet, but I'm continuing to improve.";

        const sources: Source[] = Array.isArray(payload?.passages)
          ? payload.passages
              .filter((p: any) => p && (p.file || p.content))
              .map((p: any, idx: number) => ({
                label: p.file || `Source ${idx + 1}`,
                url: p.url || null,
                excerpt: p.content ? truncate(p.content.replace(/\s+/g, " ").trim()) : null,
              }))
          : [];

        const includeProviders = shouldSuggestProviders(trimmedQuestion);
        const providerSuggestions = includeProviders
          ? DEMO_PROVIDER_PREVIEWS.slice(0, 2).map((provider) => ({ ...provider }))
          : undefined;
        const providerLink = includeProviders
          ? `/providers?insurance=${encodeURIComponent(insurance)}&plan=${encodeURIComponent(plan)}&zip=${encodeURIComponent(
              zip
            )}&question=${encodeURIComponent(trimmedQuestion)}`
          : undefined;

        const assistantMessage: Message = {
          id: (Date.now() + 1).toString(),
          role: "assistant",
          content: resolvedAnswer,
          sources,
          providers: providerSuggestions,
          providerLink,
        };

        setMessages((prev) => [...prev, assistantMessage]);
      } catch (error: any) {
        const message = error?.message || "Unexpected error";
        const assistantMessage: Message = {
          id: (Date.now() + 1).toString(),
          role: "assistant",
          content: `I ran into an issue retrieving plan details. ${message}. Try again in a moment or double-check your plan choice.`,
        };
        setMessages((prev) => [...prev, assistantMessage]);
      } finally {
        setIsLoading(false);
      }
    },
    [insurance, plan, zip]
  );

  useEffect(() => {
    const autoStartParam = searchParams.get("autostart");
    const questionParam = searchParams.get("question");

    if (
      autoStartParam === "1" &&
      questionParam &&
      planIsSupported &&
      insurance &&
      plan &&
      zip &&
      !hasAutostartedRef.current
    ) {
      hasAutostartedRef.current = true;
      setHasStarted(true);
      setIsTransitioning(false);
      submitQuestion(questionParam);
    }
  }, [searchParams, insurance, plan, zip, planIsSupported, submitQuestion]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentInput.trim()) return;
    if (!hasStarted && (!insurance || !plan || !zip)) return;

    if (!hasStarted) {
      setIsTransitioning(true);
      setTimeout(() => {
        setHasStarted(true);
        setTimeout(() => {
          setIsTransitioning(false);
        }, 50);
      }, 300);
    }

    await submitQuestion(currentInput);
  };

  const handleNewConversation = () => {
    setHasStarted(false);
    setMessages([]);
    setCurrentInput("");
  };

  return (
    <div className="min-h-screen py-8">
      <div className="mx-auto w-full max-w-3xl px-4 sm:px-6 lg:px-8">
        {/* Show initial form if conversation hasn't started */}
        {!hasStarted && (
          <div 
            className={`flex min-h-[calc(100vh-8rem)] items-center transition-opacity duration-300 ${
              isTransitioning ? 'opacity-0' : 'opacity-100'
            }`}
          >
            <div className="w-full">
              {/* Header */}
              <div className="text-center">
                <div className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-blue-50 to-blue-100/80 px-4 py-2 shadow-sm ring-1 ring-blue-400/20">
                  <Image 
                    src="/Form-Validation-Check-Double-2--Streamline-Freehand.svg"
                    alt="Check icon"
                    width={14}
                    height={14}
                    className="h-3.5 w-3.5"
                  />
                  <span className="text-xs font-bold text-blue-600">Clear answers, better coverage</span>
                </div>
                
                <h1 className="mt-4 text-3xl font-bold tracking-tight text-gray-900 sm:text-4xl">
                  OpenScope Health Benefit Navigation
                </h1>
              </div>

              {/* Form Card */}
              <div className="mt-6">
                <div className="overflow-hidden rounded-2xl border border-gray-200/80 bg-white shadow-xl shadow-gray-900/5 ring-1 ring-gray-900/[0.03]">
                  {/* Header */}
                  <div className="border-b border-gray-100 bg-gradient-to-br from-gray-50/50 to-white px-6 py-4">
                    <div className="flex items-start gap-3">
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center">
                        <Image 
                          src="/Ai-Robot-Medical--Streamline-Freehand.svg" 
                          alt="AI Assistant" 
                          width={36} 
                          height={36}
                          className="h-9 w-9"
                        />
                      </div>
                      <div className="min-w-0 flex-1 pt-0.5">
                        <h2 className="text-sm font-bold tracking-tight text-gray-900">OpenScope Assistant</h2>
                        <p className="mt-0.5 text-xs leading-relaxed text-gray-600">
                          Built on verified health plan data so you know what's covered before you go
                        </p>
                      </div>
                    </div>
                  </div>

                  <form onSubmit={handleSubmit} className="grid gap-4 p-6">
                    <div className="grid gap-4 sm:grid-cols-[1fr_auto]">
                      <div>
                        <label className="mb-2 block text-sm font-bold text-gray-900">Insurance provider</label>
                        <select
                          value={insurance}
                          onChange={(e) => setInsurance(e.target.value)}
                          className="w-full rounded-lg border border-gray-200/80 bg-white px-4 py-3 text-sm text-gray-900 shadow-sm ring-1 ring-gray-900/[0.03] outline-none transition-all hover:border-gray-300 hover:shadow focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                          required
                        >
                          <option value="" disabled>Select your provider</option>
                          <option>Aetna</option>
                          <option>BlueCross BlueShield</option>
                          <option>Cigna</option>
                          <option>UnitedHealthcare</option>
                          <option>Kaiser Permanente</option>
                          <option>Medicare</option>
                          <option>Medicaid</option>
                          <option>Other</option>
                        </select>
                      </div>

                      <div className="sm:w-32">
                        <label className="mb-2 block text-sm font-bold text-gray-900">ZIP code</label>
                        <input
                          value={zip}
                          onChange={(e) => setZip(e.target.value)}
                          inputMode="numeric"
                          pattern="\d{5}"
                          placeholder="94105"
                          className="w-full rounded-lg border border-gray-200/80 bg-white px-4 py-3 text-sm text-gray-900 shadow-sm ring-1 ring-gray-900/[0.03] outline-none transition-all placeholder:text-gray-400 hover:border-gray-300 hover:shadow focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                          required
                        />
                      </div>
                    </div>

                    <div className="relative">
                      <label className="mb-2 block text-sm font-bold text-gray-900">Plan</label>
                      <select
                        value={plan}
                        onChange={(e) => setPlan(e.target.value)}
                        onClick={handlePlanClick}
                        disabled={!insurance}
                        className="w-full rounded-lg border border-gray-200/80 bg-white px-4 py-3 text-sm text-gray-900 shadow-sm ring-1 ring-gray-900/[0.03] outline-none transition-all hover:border-gray-300 hover:shadow focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 disabled:cursor-not-allowed disabled:bg-gray-50"
                        required
                      >
                        <option value="" disabled>
                          {insurance ? "Select your plan" : "e.g., Blue Options PPO, Cigna Open Access Plus"}
                        </option>
                        {availablePlans.map((planOption) => (
                          <option key={planOption} value={planOption}>
                            {planOption}
                          </option>
                        ))}
                      </select>
                      
                      {/* All WV plans are now supported */}
                      
                      {/* Warning tooltip */}
                      {showPlanWarning && (
                        <div className="absolute -bottom-14 left-0 right-0 z-10 animate-fadeIn">
                          <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 shadow-md">
                            <div className="flex items-start gap-2">
                              <svg className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" fill="currentColor" viewBox="0 0 20 20">
                                <path fillRule="evenodd" d="M8.485 2.495c.673-1.167 2.357-1.167 3.03 0l6.28 10.875c.673 1.167-.17 2.625-1.516 2.625H3.72c-1.347 0-2.189-1.458-1.515-2.625L8.485 2.495zM10 5a.75.75 0 01.75.75v3.5a.75.75 0 01-1.5 0v-3.5A.75.75 0 0110 5zm0 9a1 1 0 100-2 1 1 0 000 2z" clipRule="evenodd" />
                              </svg>
                              <p className="text-xs font-medium text-amber-800">
                                Please select your insurance provider first
                              </p>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>

                    <div>
                      <div className="mb-2 flex items-center justify-between">
                        <label className="block text-sm font-bold text-gray-900">How can we help?</label>
                        <span className="text-xs font-bold text-gray-500">{currentInput.length}/200</span>
                      </div>
                      <textarea
                        value={currentInput}
                        onChange={(e) => setCurrentInput(e.target.value.slice(0, 200))}
                        rows={3}
                        placeholder="Is my MRI covered? What's my copay for dermatology? Where can I go in-network?"
                        className="w-full resize-none rounded-lg border border-gray-200/80 bg-white px-4 py-3 text-sm leading-relaxed text-gray-900 shadow-sm ring-1 ring-gray-900/[0.03] outline-none transition-all placeholder:text-gray-400 hover:border-gray-300 hover:shadow focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                      />
                    </div>

                    <button
                      type="submit"
                      className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-gradient-to-br from-blue-400 to-blue-500 px-5 py-3 text-sm font-bold text-white shadow-md shadow-blue-400/20 ring-1 ring-blue-400/10 transition-all hover:shadow-lg hover:shadow-blue-400/30 focus:outline-none focus:ring-2 focus:ring-blue-400/30 active:scale-[0.98]"
                    >
                      Get my answer
                      <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M14 5l7 7m0 0l-7 7m7-7H3" />
                      </svg>
                    </button>
                  </form>
                </div>

                <div className="mt-3 text-center">
                  <p className="text-xs text-gray-500">
                    Your information is secure and only used to provide accurate coverage details
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Show chat interface once conversation starts */}
        {hasStarted && (
          <div 
            className={`space-y-4 py-8 transition-all duration-500 ${
              isTransitioning ? 'opacity-0 translate-y-4' : 'opacity-100 translate-y-0'
            }`}
          >
            {/* Context Bar */}
            <div className="flex items-center justify-between rounded-lg border border-gray-200/80 bg-white px-4 py-3 shadow-sm animate-fadeIn">
              <div className="flex items-center gap-3">
                <Image 
                  src="/Ai-Robot-Medical--Streamline-Freehand.svg" 
                  alt="AI Assistant" 
                  width={32} 
                  height={32}
                  className="h-8 w-8"
                />
                <div className="text-sm">
                  <span className="font-bold text-gray-900">{insurance}</span>
                  <span className="text-gray-500"> · </span>
                  <span className="text-gray-600">{plan}</span>
                  <span className="text-gray-500"> · </span>
                  <span className="text-gray-600">{zip}</span>
                </div>
              </div>
              <button
                onClick={handleNewConversation}
                className="text-xs font-semibold text-gray-500 hover:text-gray-700"
              >
                New conversation
              </button>
            </div>

            {/* Chat Container */}
            <div className="overflow-hidden rounded-2xl border border-blue-100 bg-gradient-to-br from-blue-50/40 via-white to-indigo-50/30 p-6 shadow-sm ring-1 ring-blue-100/50 animate-fadeIn" style={{ animationDelay: '0.1s' }}>
              <div className="space-y-4">
                {messages.map((message, idx) => (
                  <div
                    key={message.id}
                    className={`flex ${message.role === "user" ? "justify-end" : "justify-start"} animate-fadeIn`}
                    style={{ animationDelay: `${idx * 0.1}s` }}
                  >
                    {message.role === "user" ? (
                      <div className="max-w-[82%] rounded-2xl rounded-tr-sm bg-white px-4 py-3 shadow-sm ring-1 ring-gray-900/[0.08]">
                        <p className="whitespace-pre-wrap text-sm leading-relaxed text-gray-800">
                          {message.content}
                        </p>
                      </div>
                    ) : (
                      <div className="max-w-full space-y-2.5">
                        <div className="rounded-2xl rounded-tl-sm bg-gradient-to-br from-blue-400/50 to-blue-500/50 px-4 py-3.5 shadow-md shadow-blue-400/10">
                          <p className="whitespace-pre-wrap text-sm font-medium leading-relaxed text-blue-900">
                            {message.content}
                          </p>
                        </div>
                        
                        {/* Provider Cards */}
                        {message.providers && message.providers.length > 0 && (
                          <div className="space-y-3">
                            <div className="overflow-hidden rounded-xl border border-gray-200/80 bg-white shadow-md ring-1 ring-gray-900/[0.03]">
                              {message.providers.map((provider, idx) => (
                                <div key={idx}>
                                  {idx > 0 && <div className="border-t border-gray-100"></div>}
                                  <div className="group p-4 transition-all hover:bg-gray-50/50">
                                    <div className="flex items-start gap-3.5">
                                      {/* Doctor Photo */}
                                      <div className="h-16 w-16 shrink-0 overflow-hidden rounded-full shadow-md ring-2 ring-blue-100">
                                        <Image 
                                          src={provider.image} 
                                          alt={provider.name} 
                                          width={64} 
                                          height={64} 
                                          className="h-full w-full object-cover"
                                        />
                                      </div>
                                      
                                      <div className="min-w-0 flex-1">
                                        <div className="mb-1.5 flex items-start justify-between gap-2">
                                          <div>
                                            <h4 className="text-sm font-bold tracking-tight text-gray-900">{provider.name}</h4>
                                            <p className="text-xs font-medium text-gray-500">{provider.specialty} · {provider.degree}</p>
                                          </div>
                                          <div className="flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 ring-1 ring-emerald-100">
                                            <div className="h-1.5 w-1.5 rounded-full bg-emerald-500"></div>
                                            <span className="text-xs font-semibold text-emerald-700">In-network</span>
                                          </div>
                                        </div>
                                        
                                        <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-gray-600">
                                          <div className="flex items-center gap-1">
                                            <svg className="h-3.5 w-3.5 fill-amber-400" viewBox="0 0 20 20">
                                              <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
                                            </svg>
                                            <span className="font-bold text-gray-900">{provider.rating}</span>
                                            <span className="text-gray-500">({provider.reviewCount})</span>
                                          </div>
                                          <div className="flex items-center gap-1">
                                            <svg className="h-3.5 w-3.5 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                                              <path strokeLinecap="round" strokeLinejoin="round" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                                              <path strokeLinecap="round" strokeLinejoin="round" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                                            </svg>
                                            <span>{provider.distance}</span>
                                          </div>
                                          <div className="flex items-center gap-1">
                                            <svg className="h-3.5 w-3.5 text-emerald-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                                              <path strokeLinecap="round" strokeLinejoin="round" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                                            </svg>
                                            <span className="font-bold text-emerald-600">{provider.nextAvailable}</span>
                                          </div>
                                        </div>
                                        
                                        {/* Mini Calendar */}
                                        <div className="mt-2.5 flex gap-1">
                                          {provider.availability.map((slot, slotIdx) => (
                                            <div
                                              key={slotIdx}
                                              className={`flex flex-1 flex-col items-center rounded border px-1 py-1.5 ${
                                                slot.available
                                                  ? 'border-blue-400 bg-blue-400 shadow-sm'
                                                  : 'border-gray-200 bg-white'
                                              }`}
                                            >
                                              <div className={`text-[9px] font-bold uppercase ${slot.available ? 'text-white/80' : 'text-gray-500'}`}>
                                                {slot.day}
                                              </div>
                                              <div className={`text-xs font-semibold ${slot.available ? 'text-white' : 'text-gray-600'}`}>
                                                {slot.date}
                                              </div>
                                              <div className={`mt-0.5 text-[10px] ${slot.available ? 'text-white/70' : 'text-gray-400'}`}>
                                                {slot.available ? `${slot.count ?? 0} slots` : 'Full'}
                                              </div>
                                            </div>
                                          ))}
                                        </div>
                                      </div>
                                    </div>
                                  </div>
                                </div>
                              ))}
                            </div>

                            {message.providerLink && (
                              <div className="text-right">
                                <a
                                  href={message.providerLink}
                                  className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:text-blue-700"
                                >
                                  View more in-network doctors
                                  <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                                    <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
                                  </svg>
                                </a>
                              </div>
                            )}
                          </div>
                        )}

                        {message.sources && message.sources.length > 0 && (
                          <div className="space-y-2 rounded-xl border border-blue-100/70 bg-white/95 p-4 shadow-sm ring-1 ring-blue-100/60">
                            <p className="text-xs font-semibold uppercase tracking-wide text-blue-900">Sources</p>
                            <div className="space-y-3">
                              {message.sources.map((source, sourceIdx) => (
                                <div key={`${source.label}-${sourceIdx}`} className="rounded-lg border border-blue-100/60 bg-blue-50/40 p-3">
                                  <div className="flex items-center justify-between gap-3">
                                    <span className="text-xs font-semibold text-blue-900">{source.label}</span>
                                    {source.url && (
                                      <a
                                        href={source.url}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="text-xs font-semibold text-blue-600 hover:text-blue-700"
                                      >
                                        View
                                      </a>
                                    )}
                                  </div>
                                  {source.excerpt && (
                                    <p className="mt-2 text-xs leading-relaxed text-blue-900/80">{source.excerpt}</p>
                                  )}
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                ))}

                {/* Loading indicator */}
                {isLoading && (
                  <div className="flex justify-start">
                    <div className="rounded-2xl rounded-tl-sm bg-gradient-to-br from-blue-400/50 to-blue-500/50 px-4 py-3.5 shadow-md shadow-blue-400/10">
                      <div className="flex gap-1">
                        <div className="h-2 w-2 animate-bounce rounded-full bg-blue-600 [animation-delay:-0.3s]"></div>
                        <div className="h-2 w-2 animate-bounce rounded-full bg-blue-600 [animation-delay:-0.15s]"></div>
                        <div className="h-2 w-2 animate-bounce rounded-full bg-blue-600"></div>
                      </div>
                    </div>
                  </div>
                )}

                {/* Follow-up Input */}
                <form onSubmit={handleSubmit}>
                  <div className="relative flex w-full items-center gap-2 rounded-lg border border-gray-300 bg-white px-4 py-3 shadow-sm ring-1 ring-gray-900/[0.03]">
                    <input 
                      type="text" 
                      value={currentInput}
                      onChange={(e) => setCurrentInput(e.target.value)}
                      placeholder="Ask a follow-up question..."
                      className="flex-1 text-sm text-gray-800 placeholder:text-gray-400 bg-transparent outline-none"
                      disabled={isLoading}
                    />
                    <button
                      type="submit"
                      disabled={isLoading || !currentInput.trim()}
                      className="disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      <svg className="h-5 w-5 text-blue-400 hover:text-blue-500 transition-colors" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
                      </svg>
                    </button>
                  </div>
                </form>

                <div ref={messagesEndRef} />
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
