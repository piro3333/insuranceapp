"use client";

import { useState } from "react";
import Image from "next/image";

export default function LandingPage() {
  const [insurance, setInsurance] = useState("");
  const [plan, setPlan] = useState("");
  const [zip, setZip] = useState("");
  const [question, setQuestion] = useState("");
  const [showPlanHelp, setShowPlanHelp] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    // Replace with your flow (e.g., router.push with query params)
    console.log({ insurance, plan, zip, question });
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
            <div className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-blue-50 to-blue-100/80 px-4 py-2 shadow-sm ring-1 ring-blue-600/10">
              <svg className="h-3.5 w-3.5 text-blue-600" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
              </svg>
              <span className="text-xs font-bold text-blue-700">Clear answers, better coverage</span>
            </div>
            <h1 className="mt-7 text-[2.75rem] font-bold leading-[1.05] tracking-[-0.02em] text-gray-900 sm:text-5xl lg:text-[3.75rem]">
              <span className="bg-gradient-to-br from-gray-900 via-gray-800 to-gray-900 bg-clip-text text-transparent">
                Clarity on coverage.
              </span>
              <br />
              <span className="bg-gradient-to-br from-gray-900 via-gray-800 to-gray-900 bg-clip-text text-transparent">
                Confidence in care.
              </span>
            </h1>
            <p className="mt-7 max-w-xl text-[1.125rem] leading-[1.7] text-gray-600">
              AI that simplifies health insurance: check coverage, calculate costs, and find in-network options instantly
            </p>

            {/* Hero Section - Image and Steps */}
            <div className="mt-10 flex flex-col md:flex-row items-center gap-8 md:gap-12">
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
              <div className="flex-1 space-y-6">
                <div className="flex items-start gap-4">
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-blue-50 to-blue-100 text-blue-600 shadow-sm ring-1 ring-blue-600/10">
                    <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z" />
                    </svg>
                  </div>
                  <div className="flex-1">
                    <h3 className="text-lg font-semibold text-gray-900">Ask in plain language</h3>
                    <p className="mt-1 text-sm leading-relaxed text-gray-600">Type your question naturally—like talking to someone who understands insurance.</p>
                  </div>
                </div>

                <div className="flex items-start gap-4">
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-blue-50 to-blue-100 text-blue-600 shadow-sm ring-1 ring-blue-600/10">
                    <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                  </div>
                  <div className="flex-1">
                    <h3 className="text-lg font-semibold text-gray-900">AI checks your coverage</h3>
                    <p className="mt-1 text-sm leading-relaxed text-gray-600">Instantly looks up your specific plan details, costs, and in-network options.</p>
                  </div>
                </div>

                <div className="flex items-start gap-4">
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-blue-50 to-blue-100 text-blue-600 shadow-sm ring-1 ring-blue-600/10">
                    <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M13 10V3L4 14h7v7l9-11h-7z" />
                    </svg>
                  </div>
                  <div className="flex-1">
                    <h3 className="text-lg font-semibold text-gray-900">Get your answer and next steps</h3>
                    <p className="mt-1 text-sm leading-relaxed text-gray-600">Clear information about what's covered, where to go, and what you'll pay.</p>
                  </div>
                </div>
              </div>
            </div>

            {/* Preview Chat Bubble */}
            <div className="mt-10 overflow-hidden rounded-2xl border border-blue-100 bg-gradient-to-br from-blue-50/40 via-white to-indigo-50/30 p-6 shadow-sm ring-1 ring-blue-100/50">
              <div className="mb-5 flex items-center gap-2.5">
                <div className="rounded-xl bg-gradient-to-br from-blue-500 to-blue-600 p-2 shadow-sm shadow-blue-200">
                  <svg className="h-4 w-4 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                    <path strokeLinecap="round" strokeLinejoin="round" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                  </svg>
                </div>
                <div className="flex-1">
                  <p className="text-sm font-bold tracking-tight text-gray-900">Example conversation</p>
                  <p className="text-xs text-gray-600">See how it works in action</p>
          </div>
              </div>
              <div className="space-y-4">
                {/* User Question */}
                <div className="flex justify-end">
                  <div className="max-w-[82%] rounded-2xl rounded-tr-sm bg-white px-4 py-3 shadow-sm ring-1 ring-gray-900/[0.08]">
                    <p className="text-sm leading-relaxed text-gray-800">
                      I want to see a dermatologist for a skin concern. Do I need a referral from my primary care doctor first?
                    </p>
                  </div>
                </div>
                
                {/* Assistant Response */}
                <div className="flex justify-start">
                  <div className="max-w-full space-y-2.5">
                    <div className="rounded-2xl rounded-tl-sm bg-gradient-to-br from-blue-600/50 to-blue-700/50 px-4 py-3.5 shadow-md shadow-blue-600/10">
                      <p className="text-sm font-medium leading-relaxed text-blue-900">
                        Good news! With your Blue Options PPO plan, you don't need a referral to see a dermatologist. Here are 3 highly-rated dermatologists near 94105 in your network:
                      </p>
                    </div>

                    {/* Provider Cards - Combined Container */}
                    <div className="overflow-hidden rounded-xl border border-gray-200/80 bg-white shadow-md ring-1 ring-gray-900/[0.03]">
                      {/* Doctor 1 */}
                      <div className="group transition-all hover:bg-gray-50/50">
                        <div className="flex items-start gap-3.5 p-4">
                          {/* Doctor Photo */}
                          <div className="h-16 w-16 shrink-0 overflow-hidden rounded-full shadow-md ring-2 ring-blue-100">
                            <Image 
                              src="/drbrody.png" 
                              alt="Dr. Jyotsna Vincent" 
                              width={64} 
                              height={64} 
                              className="h-full w-full object-cover"
                            />
                          </div>
                          
                          <div className="min-w-0 flex-1">
                            <div className="mb-1.5 flex items-start justify-between gap-2">
                              <div>
                                <h4 className="text-sm font-bold tracking-tight text-gray-900">Dr. Jyotsna Vincent</h4>
                                <p className="text-xs font-medium text-gray-500">Dermatology · MD</p>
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
                                <span className="font-bold text-gray-900">5.0</span>
                                <span className="text-gray-500">(39)</span>
                              </div>
                              <div className="flex items-center gap-1">
                                <svg className="h-3.5 w-3.5 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                                  <path strokeLinecap="round" strokeLinejoin="round" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                                  <path strokeLinecap="round" strokeLinejoin="round" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                                </svg>
                                <span>1.2 mi</span>
                              </div>
                              <div className="flex items-center gap-1">
                                <svg className="h-3.5 w-3.5 text-emerald-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                                </svg>
                                <span className="font-bold text-emerald-600">Today 2pm</span>
                              </div>
                            </div>
                            
                            {/* Mini Calendar - Available Appointments */}
                            <div className="mt-2.5 flex gap-1">
                              <div className="flex flex-1 flex-col items-center rounded border border-gray-200 bg-white px-1 py-1.5">
                                <div className="text-[9px] font-bold uppercase text-gray-500">Mon</div>
                                <div className="text-[11px] font-semibold text-gray-700">Oct 27</div>
                                <div className="mt-0.5 text-[9px] font-medium text-gray-400">No</div>
                              </div>
                              <div className="flex flex-1 flex-col items-center rounded border border-blue-500 bg-blue-500 px-1 py-1.5 shadow-sm">
                                <div className="text-[9px] font-bold uppercase text-white/80">Tue</div>
                                <div className="text-[11px] font-semibold text-white">Oct 28</div>
                                <div className="mt-0.5 text-[9px] font-bold text-white">4</div>
                              </div>
                              <div className="flex flex-1 flex-col items-center rounded border border-blue-500 bg-blue-500 px-1 py-1.5 shadow-sm">
                                <div className="text-[9px] font-bold uppercase text-white/80">Wed</div>
                                <div className="text-[11px] font-semibold text-white">Oct 29</div>
                                <div className="mt-0.5 text-[9px] font-bold text-white">6</div>
                              </div>
                              <div className="flex flex-1 flex-col items-center rounded border border-gray-200 bg-white px-1 py-1.5">
                                <div className="text-[9px] font-bold uppercase text-gray-500">Thu</div>
                                <div className="text-[11px] font-semibold text-gray-700">Oct 30</div>
                                <div className="mt-0.5 text-[9px] font-medium text-gray-400">No</div>
                              </div>
                              <div className="flex flex-1 flex-col items-center rounded border border-blue-400 bg-blue-400 px-1 py-1.5 shadow-sm">
                                <div className="text-[9px] font-bold uppercase text-white/80">Fri</div>
                                <div className="text-[11px] font-semibold text-white">Oct 31</div>
                                <div className="mt-0.5 text-[9px] font-bold text-white">2</div>
                              </div>
                            </div>
                            
                            <div className="mt-3 flex items-center gap-2">
                              <button className="flex-1 rounded-lg border border-blue-600/80 bg-blue-50 px-3 py-2 text-xs font-bold text-blue-700 shadow-sm transition-all hover:border-blue-600 hover:bg-blue-100 hover:shadow">
                                See availability
                              </button>
                              <button className="rounded-lg border border-gray-300 bg-white px-3 py-2 text-xs font-semibold text-gray-700 shadow-sm transition-all hover:bg-gray-50 hover:shadow">
                                View profile
                              </button>
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* Divider */}
                      <div className="border-t border-gray-100"></div>

                      {/* Doctor 2 */}
                      <div className="group transition-all hover:bg-gray-50/50">
                        <div className="flex items-start gap-3.5 p-4">
                          {/* Doctor Photo */}
                          <div className="h-16 w-16 shrink-0 overflow-hidden rounded-full shadow-md ring-2 ring-purple-100">
                            <Image 
                              src="/dralex.png" 
                              alt="Dr. Pardeep Taunk" 
                              width={64} 
                              height={64} 
                              className="h-full w-full object-cover"
                            />
                          </div>
                          
                          <div className="min-w-0 flex-1">
                            <div className="mb-1.5 flex items-start justify-between gap-2">
                              <div>
                                <h4 className="text-sm font-bold tracking-tight text-gray-900">Dr. Pardeep Taunk</h4>
                                <p className="text-xs font-medium text-gray-500">Dermatology · MD</p>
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
                                <span className="font-bold text-gray-900">4.9</span>
                                <span className="text-gray-500">(58)</span>
                              </div>
                              <div className="flex items-center gap-1">
                                <svg className="h-3.5 w-3.5 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                                  <path strokeLinecap="round" strokeLinejoin="round" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                                  <path strokeLinecap="round" strokeLinejoin="round" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                                </svg>
                                <span>2.8 mi</span>
                              </div>
                              <div className="flex items-center gap-1">
                                <svg className="h-3.5 w-3.5 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                                </svg>
                                <span>Tomorrow 9am</span>
                              </div>
                            </div>
                            
                            {/* Mini Calendar - Available Appointments */}
                            <div className="mt-2.5 flex gap-1">
                              <div className="flex flex-1 flex-col items-center rounded border border-gray-200 bg-white px-1 py-1.5">
                                <div className="text-[9px] font-bold uppercase text-gray-500">Tue</div>
                                <div className="text-[11px] font-semibold text-gray-700">Oct 28</div>
                                <div className="mt-0.5 text-[9px] font-medium text-gray-400">No</div>
                              </div>
                              <div className="flex flex-1 flex-col items-center rounded border border-blue-500 bg-blue-500 px-1 py-1.5 shadow-sm">
                                <div className="text-[9px] font-bold uppercase text-white/80">Wed</div>
                                <div className="text-[11px] font-semibold text-white">Oct 29</div>
                                <div className="mt-0.5 text-[9px] font-bold text-white">5</div>
                              </div>
                              <div className="flex flex-1 flex-col items-center rounded border border-blue-500 bg-blue-500 px-1 py-1.5 shadow-sm">
                                <div className="text-[9px] font-bold uppercase text-white/80">Thu</div>
                                <div className="text-[11px] font-semibold text-white">Oct 30</div>
                                <div className="mt-0.5 text-[9px] font-bold text-white">3</div>
                              </div>
                              <div className="flex flex-1 flex-col items-center rounded border border-blue-500 bg-blue-500 px-1 py-1.5 shadow-sm">
                                <div className="text-[9px] font-bold uppercase text-white/80">Fri</div>
                                <div className="text-[11px] font-semibold text-white">Oct 31</div>
                                <div className="mt-0.5 text-[9px] font-bold text-white">7</div>
                              </div>
                              <div className="flex flex-1 flex-col items-center rounded border border-gray-200 bg-white px-1 py-1.5">
                                <div className="text-[9px] font-bold uppercase text-gray-500">Sat</div>
                                <div className="text-[11px] font-semibold text-gray-700">Nov 1</div>
                                <div className="mt-0.5 text-[9px] font-medium text-gray-400">No</div>
                              </div>
                            </div>
                            
                            <div className="mt-3 flex items-center gap-2">
                              <button className="flex-1 rounded-lg border border-blue-600/80 bg-blue-50 px-3 py-2 text-xs font-bold text-blue-700 shadow-sm transition-all hover:border-blue-600 hover:bg-blue-100 hover:shadow">
                                See availability
                              </button>
                              <button className="rounded-lg border border-gray-300 bg-white px-3 py-2 text-xs font-semibold text-gray-700 shadow-sm transition-all hover:bg-gray-50 hover:shadow">
                                View profile
                              </button>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* View All Link */}
                    <button className="group flex w-full items-center justify-center gap-1.5 rounded-lg border border-gray-200/80 bg-white px-4 py-3 text-xs font-bold text-gray-700 shadow-sm ring-1 ring-gray-900/[0.03] transition-all hover:border-blue-200 hover:bg-blue-50 hover:text-blue-700 hover:shadow hover:ring-blue-100/50">
                      <span>View all 3 dermatologists</span>
                      <svg className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
                      </svg>
                    </button>
                  </div>
                </div>
              </div>
                </div>
              </div>

            {/* How it works */}
            <div>
              <div className="text-center">
                <h2 className="text-3xl font-bold tracking-tight text-gray-900">How it works</h2>
                <p className="mt-3 text-lg text-gray-600">Simple, conversational, and personalized to you</p>
              </div>
              <div className="mt-12 grid gap-8 md:grid-cols-3">
                <Step
                  icon={
                    <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z" />
                    </svg>
                  }
                  title="Ask in plain language"
                  desc="Type your question naturally—like talking to someone who understands insurance."
                />
                <Step
                  icon={
                    <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                  }
                  title="AI checks your coverage"
                  desc="Instantly looks up your specific plan details, costs, and in-network options."
                />
                <Step
                  icon={
                    <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M13 10V3L4 14h7v7l9-11h-7z" />
                    </svg>
                  }
                  title="Get your answer"
                  desc="Clear information about what's covered, where to go, and what you'll pay."
                />
              </div>
              </div>

            {/* Example Questions */}
            <div>
              <h3 className="text-center text-sm font-semibold uppercase tracking-wide text-gray-500">Example questions you can ask</h3>
              <div className="mt-6 grid gap-3 sm:grid-cols-2">
                {[
                  { emoji: "🩺", question: "Is my specialist visit covered?", category: "COVERAGE" },
                  { emoji: "🤧", question: "Stuffy nose and congestion for a few days", category: "COLD SYMPTOMS" },
                  { emoji: "💊", question: "Is this medication covered by my plan?", category: "PRESCRIPTIONS" },
                  { emoji: "🏥", question: "Where can I get an MRI nearby?", category: "IMAGING" },
                  { emoji: "💰", question: "What's my copay for urgent care?", category: "COSTS" },
                  { emoji: "📋", question: "Do I need a referral to see a specialist?", category: "REFERRALS" },
                ].map((item, idx) => (
                  <a
                    key={idx}
                    href="#get-started"
                    className="group flex items-start gap-3 rounded-xl border border-gray-200/80 bg-white p-4 shadow-sm ring-1 ring-gray-900/[0.03] transition-all hover:border-blue-200 hover:bg-blue-50/30 hover:shadow hover:ring-blue-100/50"
                  >
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center text-2xl">
                      {item.emoji}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium leading-snug text-gray-900 group-hover:text-blue-900">
                        {item.question}
                      </p>
                      <p className="mt-1 text-xs font-semibold uppercase tracking-wide text-gray-500 group-hover:text-blue-600">
                        {item.category}
                      </p>
                    </div>
                  </a>
                ))}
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
                    Built on verified plan data so you know what's covered before you go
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

                    <div>
                <label className="mb-2.5 block text-sm font-bold text-gray-900">What's your plan called?</label>
                <input
                  value={plan}
                  onChange={(e) => setPlan(e.target.value)}
                  placeholder="e.g., Blue Options PPO, Cigna Open Access Plus"
                  className="w-full rounded-lg border border-gray-200/80 bg-white px-4 py-3 text-sm text-gray-900 shadow-sm ring-1 ring-gray-900/[0.03] outline-none transition-all placeholder:text-gray-400 hover:border-gray-300 hover:shadow focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                  required
                />
                      </div>

              <div>
                <div className="mb-2.5 flex items-center justify-between">
                  <label className="block text-sm font-bold text-gray-900">What do you want to figure out?</label>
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
                className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-gradient-to-br from-blue-600 to-blue-700 px-5 py-3.5 text-[15px] font-bold text-white shadow-md shadow-blue-600/20 ring-1 ring-blue-600/10 transition-all hover:shadow-lg hover:shadow-blue-600/30 focus:outline-none focus:ring-2 focus:ring-blue-500/30 active:scale-[0.98]"
              >
                Get my answer
                <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M14 5l7 7m0 0l-7 7m7-7H3" />
                </svg>
              </button>

              <div className="flex items-center justify-center gap-2 text-xs font-bold text-gray-600">
                <span className="inline-flex h-2 w-2 animate-pulse rounded-full bg-emerald-500 shadow-sm shadow-emerald-500/50" />
                AI Assistant Ready
              </div>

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
        <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-50 to-blue-100 text-blue-600 shadow-sm ring-1 ring-blue-600/10 transition-all group-hover:scale-110 group-hover:shadow-md">
          {icon}
        </div>
        <h3 className="mt-5 text-lg font-semibold text-gray-900">{title}</h3>
        <p className="mt-2 text-sm leading-relaxed text-gray-600">{desc}</p>
      </div>
    </div>
  );
}

