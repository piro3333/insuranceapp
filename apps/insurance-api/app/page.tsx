"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";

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

export default function LandingPage() {
  const router = useRouter();
  const [insurance, setInsurance] = useState("");
  const [plan, setPlan] = useState("");
  const [zip, setZip] = useState("");
  const [question, setQuestion] = useState("");
  const [showPlanWarning, setShowPlanWarning] = useState(false);

  // Get available plans based on selected insurance
  const availablePlans = insurance ? INSURANCE_PLANS[insurance] || [] : [];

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

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedQuestion = question.trim();
    const params = new URLSearchParams({
      insurance,
      plan,
      zip,
    });

    if (trimmedQuestion) {
      params.set("question", trimmedQuestion);
      params.set("autostart", "1");
    } else if (question) {
      params.set("question", question);
    }

    router.push(`/ask?${params.toString()}`);
  };

  return (
    <div className="min-h-screen">
      {/* Main Content Wrapper */}
      <div className="mx-auto max-w-7xl px-4 pt-8 lg:pt-12">
        <div className="flex flex-col gap-8 lg:flex-row lg:items-start lg:gap-12">
          {/* Left Column - Main Content */}
          <div className="flex-1 space-y-16 lg:space-y-20">
            {/* Hero Section */}
            <div>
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
            <h1 className="mt-7 text-[2.75rem] font-bold leading-[1.05] tracking-[-0.02em] text-gray-900 sm:text-5xl lg:text-[3.75rem]">
              <span className="bg-gradient-to-br from-gray-900 via-gray-800 to-gray-900 bg-clip-text text-transparent">
                Clarity on health coverage.
              </span>
              <br />
              <span className="bg-gradient-to-br from-gray-900 via-gray-800 to-gray-900 bg-clip-text text-transparent">
                Confidence in care.
              </span>
            </h1>
            <p className="mt-7 max-w-xl text-[1.125rem] leading-[1.7] text-gray-600">
              AI that simplifies your health insurance: check coverage, estimate costs, and find in-network options instantly
            </p>

            {/* Hero Section - Image and Steps */}
            <div className="mt-6 flex flex-col md:flex-row items-center gap-8 md:gap-12">
              {/* Hero Illustration - Left Side */}
              <div className="flex-1 flex justify-center md:justify-start">
                <Image 
                  src="/Healthy-Habits--Streamline-Brooklyn.svg" 
                  alt="Healthcare illustration" 
                  width={384} 
                  height={384}
                  className="w-[22rem] h-[22rem] opacity-90"
                />
              </div>

              {/* Steps - Right Side */}
              <div className="flex-1 space-y-5">
                <div className="flex items-start gap-4">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center">
                    <Image 
                      src="/Conversation-Question-Text-3--Streamline-Freehand.svg"
                      alt="Conversation icon"
                      width={36}
                      height={36}
                      className="h-9 w-9"
                    />
                  </div>
                  <div className="flex-1 pt-1">
                    <h3 className="text-[1.0625rem] font-bold tracking-tight text-gray-900">Ask in plain language</h3>
                    <p className="mt-1 text-sm leading-relaxed text-gray-600">Natural questions, instant understanding</p>
                  </div>
                </div>

                <div className="flex items-start gap-4">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center">
                    <Image 
                      src="/Cloud-Search--Streamline-Freehand.svg"
                      alt="Cloud search icon"
                      width={36}
                      height={36}
                      className="h-9 w-9"
                    />
                  </div>
                  <div className="flex-1 pt-1">
                    <h3 className="text-[1.0625rem] font-bold tracking-tight text-gray-900">AI checks your coverage</h3>
                    <p className="mt-1 text-sm leading-relaxed text-gray-600">Instantly verifies plan details & costs</p>
                  </div>
                </div>

                <div className="flex items-start gap-4">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center">
                    <Image 
                      src="/Customer-Action-Checklist--Streamline-Freehand 2.svg"
                      alt="Checklist icon"
                      width={36}
                      height={36}
                      className="h-9 w-9"
                    />
                  </div>
                  <div className="flex-1 pt-1">
                    <h3 className="text-[1.0625rem] font-bold tracking-tight text-gray-900">Get your answer and next steps</h3>
                    <p className="mt-1 text-sm leading-relaxed text-gray-600">Clear guidance on where to go & what to pay</p>
                  </div>
                </div>
              </div>
            </div>
              </div>

            {/* Trust Indicators */}
            <div className="rounded-2xl border border-blue-100/50 bg-gradient-to-br from-blue-50/40 via-white to-blue-50/30 p-8 shadow-sm ring-1 ring-blue-100/30">
              <div className="text-center">
                <div className="inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 shadow-sm ring-1 ring-blue-400/20">
                  <svg className="h-4 w-4 text-blue-500" fill="currentColor" viewBox="0 0 20 20">
                    <path fillRule="evenodd" d="M6.267 3.455a3.066 3.066 0 001.745-.723 3.066 3.066 0 013.976 0 3.066 3.066 0 001.745.723 3.066 3.066 0 012.812 2.812c.051.643.304 1.254.723 1.745a3.066 3.066 0 010 3.976 3.066 3.066 0 00-.723 1.745 3.066 3.066 0 01-2.812 2.812 3.066 3.066 0 00-1.745.723 3.066 3.066 0 01-3.976 0 3.066 3.066 0 00-1.745-.723 3.066 3.066 0 01-2.812-2.812 3.066 3.066 0 00-.723-1.745 3.066 3.066 0 010-3.976 3.066 3.066 0 00.723-1.745 3.066 3.066 0 012.812-2.812zm7.44 5.252a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                  </svg>
                  <span className="text-xs font-bold text-blue-600">Trusted by thousands</span>
                </div>
                <h2 className="mt-6 text-2xl font-bold tracking-tight text-gray-900">Healthcare decisions made simple</h2>
                <p className="mt-3 text-sm leading-relaxed text-gray-600">Join people who've stopped guessing about their benefits</p>
                    </div>

              <div className="mt-8 grid gap-6 sm:grid-cols-3">
                <div className="text-center">
                  <div className="text-3xl font-bold tracking-tight text-blue-500">98%</div>
                  <div className="mt-1.5 text-sm font-medium text-gray-600">Accuracy rate on coverage info</div>
                          </div>
                <div className="text-center">
                  <div className="text-3xl font-bold tracking-tight text-blue-500">&lt;30s</div>
                  <div className="mt-1.5 text-sm font-medium text-gray-600">Average response time</div>
                </div>
                <div className="text-center">
                  <div className="text-3xl font-bold tracking-tight text-blue-500">24/7</div>
                  <div className="mt-1.5 text-sm font-medium text-gray-600">Always available to help</div>
              </div>
                </div>
              </div>

            {/* How it works */}
            <div>
              <div className="text-center">
                <h2 className="text-3xl font-bold tracking-tight text-gray-900">How it works</h2>
                <p className="mt-3 text-lg text-gray-600">From benefits search to booked appointment—all in one place</p>
              </div>
              <div className="mt-12 grid gap-8 md:grid-cols-3">
                <Step
                  icon={
                    <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z" />
                    </svg>
                  }
                  title="Ask your question"
                  desc="No insurance jargon needed. Just describe what you need in your own words—like texting a friend who knows your benefits inside and out."
                />
                <Step
                  icon={
                    <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-3 7h3m-3 4h3m-6-4h.01M9 16h.01" />
                    </svg>
                  }
                  title="AI searches your actual benefits"
                  desc="Our AI instantly reads through your plan documents to find exactly what's covered, your costs, and which doctors accept your insurance—so you don't have to."
                />
                <Step
                  icon={
                    <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                    </svg>
                  }
                  title="Book with in-network doctors"
                  desc="Get matched with top-rated doctors who accept your plan, see their availability, and book your appointment—all without calling around or waiting on hold."
                />
              </div>
              </div>

            {/* Key Benefits */}
            <div>
              <div className="text-center">
                <h2 className="text-3xl font-bold tracking-tight text-gray-900">Why people love OpenScope</h2>
                <p className="mt-3 text-lg text-gray-600">Stop calling insurance companies. Start getting answers.</p>
              </div>
              
              <div className="mt-12 grid gap-6 md:grid-cols-2">
                <BenefitCard
                  title="No more phone trees"
                  description="Skip the 45-minute hold times and confusing menu options. Get instant answers in plain English."
                  icon={
                    <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" />
                      <line x1="1" y1="1" x2="23" y2="23" stroke="currentColor" strokeWidth={2} strokeLinecap="round" />
                    </svg>
                  }
                  gradient="from-red-50 to-red-100"
                  iconBg="from-red-50 to-red-100"
                  iconColor="text-red-400"
                />
                
                <BenefitCard
                  title="Your actual plan details"
                  description="Our AI reads through your specific plan documents—not generic information that might not apply to you."
                  icon={
                    <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                    </svg>
                  }
                  gradient="from-blue-50 to-blue-100"
                  iconBg="from-blue-50 to-blue-100"
                  iconColor="text-blue-400"
                />
                
                <BenefitCard
                  title="Find the right doctor"
                  description="See which highly-rated doctors near you accept your insurance and have appointments available this week."
                  icon={
                    <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                      <path strokeLinecap="round" strokeLinejoin="round" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                    </svg>
                  }
                  gradient="from-emerald-50 to-emerald-100"
                  iconBg="from-emerald-50 to-emerald-100"
                  iconColor="text-emerald-400"
                />
                
                <BenefitCard
                  title="Know costs upfront"
                  description="No surprise bills. See your copay, deductible, and out-of-pocket costs before your appointment."
                  icon={
                    <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                  }
                  gradient="from-purple-50 to-purple-100"
                  iconBg="from-purple-50 to-purple-100"
                  iconColor="text-purple-400"
                />
              </div>
            </div>

            {/* Before/After Comparison */}
            <div className="rounded-2xl border border-gray-200/80 bg-gradient-to-br from-gray-50/50 to-white p-8 md:p-10 shadow-sm ring-1 ring-gray-900/[0.03]">
              <div className="text-center">
                <h2 className="text-3xl font-bold tracking-tight text-gray-900">The old way vs. the new way</h2>
                <p className="mt-3 text-lg text-gray-600">See how OpenScope transforms your insurance experience</p>
              </div>
              
              <div className="mt-10 grid gap-6 md:grid-cols-2">
                {/* Old Way */}
                <div className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gray-100 text-gray-500">
                      <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                      </svg>
                    </div>
                    <h3 className="text-lg font-bold text-gray-900">Without OpenScope</h3>
                  </div>
                  <ul className="mt-6 space-y-4">
                    <ComparisonItem negative text="Call insurance, wait 45+ minutes on hold" />
                    <ComparisonItem negative text="Read through confusing 200-page policy documents" />
                    <ComparisonItem negative text="Call multiple doctors to check if they're in-network" />
                    <ComparisonItem negative text="Hope you understood everything correctly" />
                    <ComparisonItem negative text="Get surprise bills weeks later" />
                  </ul>
                </div>

                {/* New Way */}
                <div className="rounded-xl border border-blue-200 bg-gradient-to-br from-blue-50/50 to-white p-6 shadow-md ring-1 ring-blue-100/50">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-blue-500 text-white shadow-md shadow-blue-500/30">
                      <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                      </svg>
                    </div>
                    <h3 className="text-lg font-bold text-gray-900">With OpenScope</h3>
                  </div>
                  <ul className="mt-6 space-y-4">
                    <ComparisonItem text="Ask your question in plain English" />
                    <ComparisonItem text="Get instant answers from your actual plan" />
                    <ComparisonItem text="See in-network doctors with open appointments" />
                    <ComparisonItem text="Know your exact costs upfront" />
                    <ComparisonItem text="Book your appointment in 2 clicks" />
                  </ul>
                </div>
              </div>
            </div>

            {/* Final CTA */}
            <div className="overflow-hidden rounded-2xl border border-blue-200/70 bg-gradient-to-br from-blue-50 via-white to-blue-100 p-10 shadow-xl shadow-blue-200/40">
              <div className="grid gap-10 lg:grid-cols-[minmax(0,320px)_1fr]">
                <div className="space-y-6">
                  <span className="inline-flex items-center gap-2 rounded-full bg-blue-500/10 px-4 py-2 text-xs font-semibold uppercase tracking-wide text-blue-600 ring-1 ring-blue-400/20">
                    Contact Us
                  </span>
                  <div>
                    <h2 className="text-3xl font-bold tracking-tight text-gray-900 sm:text-4xl">Say hello!</h2>
                    <p className="mt-3 text-base leading-relaxed text-gray-600">
                      Have a health system project or partnership idea? Let’s talk about how OpenScope can support your teams and members.
                    </p>
                  </div>
                  <div className="space-y-3 text-sm text-gray-600">
                    <div className="flex items-center gap-3">
                      <span className="flex h-9 w-9 items-center justify-center rounded-full bg-blue-500/10 text-blue-500">
                        <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                          <path strokeLinecap="round" strokeLinejoin="round" d="M16 12H8m0 0l4 4m-4-4l4-4" />
                        </svg>
                      </span>
                      <div>
                        <p className="font-semibold text-gray-900">Ready for a walkthrough?</p>
                        <p className="text-xs text-gray-500">We’ll reach out within one business day.</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="flex h-9 w-9 items-center justify-center rounded-full bg-blue-500/10 text-blue-500">
                        <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                          <path strokeLinecap="round" strokeLinejoin="round" d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                        </svg>
                      </span>
                      <div>
                        <p className="font-semibold text-gray-900">introduce@openscope.health</p>
                        <p className="text-xs text-gray-500">Share a few details and we’ll take it from there.</p>
                      </div>
                    </div>
                  </div>
                </div>

                <form className="grid gap-4 rounded-2xl border border-white/70 bg-white/80 p-6 shadow-md backdrop-blur">
                  <div className="grid gap-4 sm:grid-cols-2">
                    <label className="space-y-2 text-sm font-semibold text-gray-700">
                      Full name
                      <input
                        type="text"
                        placeholder="Taylor Morgan"
                        className="w-full rounded-lg border border-gray-200 bg-white px-4 py-3 text-sm text-gray-900 shadow-sm placeholder:text-gray-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                      />
                    </label>
                    <label className="space-y-2 text-sm font-semibold text-gray-700">
                      Phone
                      <input
                        type="tel"
                        placeholder="(555) 123-4567"
                        className="w-full rounded-lg border border-gray-200 bg-white px-4 py-3 text-sm text-gray-900 shadow-sm placeholder:text-gray-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                      />
                    </label>
                    <label className="space-y-2 text-sm font-semibold text-gray-700">
                      Email address
                      <input
                        type="email"
                        placeholder="you@organization.com"
                        className="w-full rounded-lg border border-gray-200 bg-white px-4 py-3 text-sm text-gray-900 shadow-sm placeholder:text-gray-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                      />
                    </label>
                    <label className="space-y-2 text-sm font-semibold text-gray-700">
                      Organization
                      <input
                        type="text"
                        placeholder="Your Health System"
                        className="w-full rounded-lg border border-gray-200 bg-white px-4 py-3 text-sm text-gray-900 shadow-sm placeholder:text-gray-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                      />
                    </label>
                  </div>
                  <label className="space-y-2 text-sm font-semibold text-gray-700">
                    What’s on your mind?
                    <textarea
                      rows={4}
                      placeholder="Tell us about your goals, timelines, or questions."
                      className="w-full rounded-lg border border-gray-200 bg-white px-4 py-3 text-sm text-gray-900 shadow-sm placeholder:text-gray-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                    />
                  </label>
                  <button
                    type="submit"
                    className="mt-2 inline-flex items-center justify-center rounded-full bg-gradient-to-r from-blue-500 via-blue-500 to-blue-600 px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-blue-400/30 transition-all hover:scale-[1.01] focus:outline-none focus:ring-2 focus:ring-blue-500/30"
                  >
                    Submit
                  </button>
                </form>
              </div>
            </div>
          </div>

          {/* Right Column - Sticky Assistant Card */}
          <div className="lg:sticky lg:top-20 lg:w-[420px] lg:shrink-0">
            <div id="get-started" className="overflow-hidden rounded-2xl border border-gray-200/80 bg-white shadow-xl shadow-gray-900/5 ring-1 ring-gray-900/[0.03]">
            {/* Assistant Header */}
            <div className="border-b border-gray-100 bg-gradient-to-br from-gray-50/50 to-white px-6 py-6 md:px-8 md:py-7">
              <div className="flex items-start gap-3.5">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center">
                  <Image 
                    src="/Ai-Robot-Medical--Streamline-Freehand.svg" 
                    alt="AI Assistant" 
                    width={44} 
                    height={44}
                    className="h-11 w-11"
                  />
            </div>
                <div className="min-w-0 flex-1 pt-0.5">
                  <h3 className="text-base font-bold tracking-tight text-gray-900">OpenScope Assistant</h3>
                  <p className="mt-1 text-sm leading-relaxed text-gray-600">
                    Built on verified health plan data so you know what's covered before you go
                  </p>
                      </div>
                    </div>
                  </div>

            <form onSubmit={handleSubmit} className="grid gap-5 p-6 md:p-8">
              <div className="grid gap-4 sm:grid-cols-[1fr_auto]">
                <div>
                  <label className="mb-2.5 block text-sm font-bold text-gray-900">Insurance provider</label>
                  <select
                    value={insurance}
                    onChange={(e) => setInsurance(e.target.value)}
                    className="w-full rounded-lg border border-gray-200/80 bg-white px-4 py-3 text-sm text-gray-900 shadow-sm ring-1 ring-gray-900/[0.03] outline-none transition-all hover:border-gray-300 hover:shadow focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                    required
                  >
                    <option value="" disabled>
                      Select your provider
                    </option>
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
                  <label className="mb-2.5 block text-sm font-bold text-gray-900">ZIP code</label>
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
                <label className="mb-2.5 block text-sm font-bold text-gray-900">Plan</label>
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
                <div className="mb-2.5 flex items-center justify-between">
                  <label className="block text-sm font-bold text-gray-900">How can we help?</label>
                  <span className="text-xs font-bold text-gray-500">{question.length}/200</span>
                </div>
                <textarea
                  value={question}
                  onChange={(e) => setQuestion(e.target.value.slice(0, 200))}
                  rows={3}
                  placeholder="Is my MRI covered? What's my copay for dermatology? Where can I go in-network?"
                  className="w-full resize-none rounded-lg border border-gray-200/80 bg-white px-4 py-3 text-sm leading-relaxed text-gray-900 shadow-sm ring-1 ring-gray-900/[0.03] outline-none transition-all placeholder:text-gray-400 hover:border-gray-300 hover:shadow focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                />
              </div>

              <button
                type="submit"
                className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-gradient-to-br from-blue-400 to-blue-500 px-5 py-3.5 text-[15px] font-bold text-white shadow-md shadow-blue-400/20 ring-1 ring-blue-400/10 transition-all hover:shadow-lg hover:shadow-blue-400/30 focus:outline-none focus:ring-2 focus:ring-blue-400/30 active:scale-[0.98]"
              >
                Get my answer
                <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M14 5l7 7m0 0l-7 7m7-7H3" />
                </svg>
              </button>

            </form>
            </div>
          </div>
        </div>
      </div>

      {/* Footer is rendered globally in layout */}
    </div>
  );
}

function Step({
  icon,
  title,
  desc,
}: {
  icon: React.ReactNode;
  title: string;
  desc: string;
}) {
  return (
    <div className="group relative">
      <div className="flex flex-col items-center text-center">
        <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-50 to-blue-100 text-blue-400 shadow-sm ring-1 ring-blue-400/20 transition-all group-hover:scale-110 group-hover:shadow-md">
          {icon}
        </div>
        <h3 className="mt-5 text-lg font-semibold text-gray-900">{title}</h3>
        <p className="mt-2 text-sm leading-relaxed text-gray-600">{desc}</p>
      </div>
    </div>
  );
}

function BenefitCard({
  icon,
  title,
  description,
  gradient,
  iconBg,
  iconColor,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
  gradient: string;
  iconBg: string;
  iconColor: string;
}) {
  return (
    <div className="group rounded-xl border border-gray-200/80 bg-white p-6 shadow-sm ring-1 ring-gray-900/[0.03] transition-all hover:shadow-md">
      <div className={`inline-flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br ${iconBg} ${iconColor} shadow-sm ring-1 ring-gray-900/[0.05] transition-all group-hover:scale-110 group-hover:shadow`}>
        {icon}
      </div>
      <h3 className="mt-5 text-lg font-bold tracking-tight text-gray-900">{title}</h3>
      <p className="mt-2 text-sm leading-relaxed text-gray-600">{description}</p>
    </div>
  );
}

function ComparisonItem({ text, negative }: { text: string; negative?: boolean }) {
  return (
    <li className="flex items-start gap-3">
      {negative ? (
        <svg className="mt-0.5 h-5 w-5 shrink-0 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
        </svg>
      ) : (
        <svg className="mt-0.5 h-5 w-5 shrink-0 text-blue-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
        </svg>
      )}
      <span className={`text-sm leading-relaxed ${negative ? 'text-gray-600' : 'font-medium text-gray-900'}`}>
        {text}
      </span>
    </li>
  );
}

