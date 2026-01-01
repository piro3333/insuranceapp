"use client";

import { useState, useEffect } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import Image from 'next/image';
import CareLocationsMap from 'src/components/CareLocationsMap';

interface Provider {
  id: string;
  name: string;
  credentials: string;
  type: string;
  rating: number;
  reviewCount: number;
  distance: string;
  address: string;
  insuranceAccepted: string[];
  badges: string[];
  availability: {
    [day: string]: number;
  };
  photo?: string;
  expertise: string[];
  acceptingNew: boolean;
}

const SAMPLE_PROVIDERS: Provider[] = [
  {
    id: '1',
    name: 'Dr. Rebecca Morrison',
    credentials: 'MD',
    type: 'Primary Care Doctor',
    rating: 5.0,
    reviewCount: 39,
    distance: '3 mi',
    address: '501 Morris St, Ste 200, Charleston, WV 25301',
    insuranceAccepted: ['Highmark BCBS', 'PEIA', 'The Health Plan', 'Aetna Better Health'],
    badges: ['Accepting new patients', 'Highly recommended', 'Excellent wait time'],
    expertise: ['chronic diabetes'],
    acceptingNew: true,
    availability: {
      Mon: 4,
      Tue: 6,
      Thu: 6,
    },
    photo: '/drbrody.png',
  },
  {
    id: '2',
    name: 'Dr. James Harmon',
    credentials: 'MD',
    type: 'Primary Care Doctor',
    rating: 4.81,
    reviewCount: 58,
    distance: '5 mi',
    address: '3110 MacCorkle Ave SE, Ste 100, Charleston, WV 25304',
    insuranceAccepted: ['Highmark BCBS', 'PEIA', 'CareSource', 'Humana Medicare'],
    badges: ['Accepting new patients', 'Highly recommended', 'Excellent wait time'],
    expertise: ['pneumonia and respiratory infections'],
    acceptingNew: true,
    availability: {
      Mon: 2,
      Tue: 5,
      Wed: 6,
      Thu: 9,
      Fri: 4,
    },
    photo: '/dralex.png',
  },
  {
    id: '3',
    name: 'Dr. Patricia Wells',
    credentials: 'DO',
    type: 'Primary Care Doctor',
    rating: 4.95,
    reviewCount: 127,
    distance: '7 mi',
    address: '1 Medical Center Dr, Huntington, WV 25701',
    insuranceAccepted: ['Highmark BCBS', 'PEIA', 'UnitedHealthcare', 'The Health Plan'],
    badges: ['Accepting new patients', 'Top rated', 'Same day appointments'],
    expertise: ['preventive care', 'chronic disease management'],
    acceptingNew: true,
    availability: {
      Mon: 3,
      Tue: 8,
      Wed: 5,
      Fri: 7,
    },
    photo: '/drbrody.png',
  },
];

export default function ProvidersPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [providers, setProviders] = useState<Provider[]>(SAMPLE_PROVIDERS);
  const [searchLocation, setSearchLocation] = useState('Charleston, WV 25301');

  const condition = searchParams?.get('condition') || 'your needs';
  const chiefComplaint = searchParams?.get('chiefComplaint') || '';
  const encounterId = searchParams?.get('encounterId') || '';
  const diagnosis = searchParams?.get('diagnosis') || condition;
  const severity = Number(searchParams?.get('severity') || 5);
  const urgency = (searchParams?.get('urgency') || 'routine') as 'emergency' | 'urgent' | 'routine';

  useEffect(() => {
    // Placeholder for fetch providers logic
  }, [condition]);

  const getDayOfWeek = (offset: number) => {
    const date = new Date();
    date.setDate(date.getDate() + offset);
    return date.toLocaleDateString('en-US', { weekday: 'short' });
  };

  const getDateNumber = (offset: number) => {
    const date = new Date();
    date.setDate(date.getDate() + offset);
    return `${date.toLocaleString('en-US', { month: 'short' })} ${date.getDate()}`;
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 via-blue-50/30 to-purple-50/20">
      {/* Back Button */}
      <div className="bg-white border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-6 py-4">
          <button
            onClick={() => {
              if (encounterId) {
                sessionStorage.setItem('returnToEncounter', encounterId);
                router.push('/');
              } else {
                router.back();
              }
            }}
            className="inline-flex items-center gap-2 text-gray-600 hover:text-gray-900 font-semibold text-sm transition-all group"
          >
            <svg className="w-5 h-5 group-hover:-translate-x-1 transition-transform" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
            </svg>
            Back
          </button>
        </div>
      </div>

      {/* Header */}
      <div className="bg-white border-b-2 border-gray-100 shadow-sm">
        <div className="max-w-7xl mx-auto px-6 py-6">
          <div className="flex items-start gap-3 mb-4">
            <div className="flex-shrink-0 mt-1">
              <svg className="w-6 h-6 text-blue-600" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
              </svg>
            </div>
            <div>
              <h1 className="text-2xl font-bold text-gray-900">
                {providers.length} providers in your area
              </h1>
              <p className="text-sm text-gray-600 mt-1">
                Providers listed may accept common insurance plans. Always confirm with the office.
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="max-w-7xl mx-auto px-6 py-8">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Providers List */}
          <div className="lg:col-span-2 space-y-6">
            <div className="flex items-center justify-between mb-6">
              <div>
                <h2 className="text-xl font-bold text-gray-900">All providers</h2>
                <p className="text-xs text-gray-500 mt-1">Availability last updated {new Date().toLocaleDateString()}</p>
              </div>
            </div>

            {providers.map((provider) => (
              <div
                key={provider.id}
                className="bg-white rounded-2xl border-2 border-gray-200 shadow-lg shadow-gray-200/50 hover:shadow-xl hover:shadow-blue-100/50 hover:border-blue-600/30 transition-all duration-200 p-6"
              >
                <div className="flex gap-6">
                  {/* Provider Photo */}
                  <div className="flex-shrink-0">
                    {provider.photo ? (
                      <div className="relative w-24 h-24 rounded-full overflow-hidden shadow-lg">
                        <Image src={provider.photo} alt={provider.name} fill className="object-cover" />
                      </div>
                    ) : (
                      <div className="w-24 h-24 rounded-full bg-gradient-to-br from-blue-400 to-purple-400 flex items-center justify-center text-white text-2xl font-bold shadow-lg">
                        {provider.name.split(' ').map((n) => n[0]).join('')}
                      </div>
                    )}
                  </div>

                  {/* Provider Info */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex-1">
                        <h3 className="text-xl font-bold text-gray-900 mb-1">
                          {provider.name}, {provider.credentials}
                        </h3>
                        <p className="text-sm text-gray-600 mb-2">{provider.type}</p>

                        {/* Rating */}
                        <div className="flex items-center gap-2 mb-3">
                          <div className="flex items-center gap-1">
                            <svg className="w-4 h-4 text-yellow-400 fill-current" viewBox="0 0 20 20">
                              <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
                            </svg>
                            <span className="text-sm font-semibold text-gray-900">{provider.rating}</span>
                          </div>
                          <span className="text-sm text-gray-500">· {provider.reviewCount} reviews</span>
                        </div>

                        {/* Location */}
                        <div className="flex items-start gap-2 mb-3">
                          <svg className="w-4 h-4 text-gray-400 mt-0.5 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                          </svg>
                          <span className="text-sm text-gray-600">{provider.distance} · {provider.address}</span>
                        </div>

                        {/* Insurance */}
                        <div className="flex items-center gap-2 mb-3">
                          <svg className="w-4 h-4 text-gray-400 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                          </svg>
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-sm text-gray-600">Accepts</span>
                            {provider.insuranceAccepted.slice(0, 3).map((insurance, idx) => (
                              <span key={idx} className="text-sm text-gray-900">{insurance}{idx < 2 ? ',' : ''}</span>
                            ))}
                            {provider.insuranceAccepted.length > 3 && (
                              <a href="#" className="text-sm text-blue-600 hover:text-blue-700 font-semibold">
                                + {provider.insuranceAccepted.length - 3} more
                              </a>
                            )}
                          </div>
                        </div>

                        {/* Badges */}
                        <div className="flex flex-wrap gap-2 mb-4">
                          {provider.badges.map((badge, idx) => (
                            <span
                              key={idx}
                              className="inline-flex items-center px-2.5 py-1 rounded-lg bg-green-50 border border-green-200 text-xs font-semibold text-green-700"
                            >
                              {badge}
                            </span>
                          ))}
                        </div>

                        {/* Expertise */}
                        {provider.expertise.length > 0 && (
                          <p className="text-sm text-gray-600 mb-4">
                            Expertise in <span className="font-semibold text-gray-900">{provider.expertise.join(', ')}</span>
                            {provider.expertise.length > 2 && (
                              <> + {provider.expertise.length - 2} more · </>
                            )}
                            <a href="#" className="text-blue-600 hover:text-blue-700 font-semibold underline">
                              Read bio
                            </a>
                          </p>
                        )}
                      </div>

                      {/* Weekly Calendar */}
                      <div className="flex-shrink-0">
                        <div className="grid grid-cols-4 gap-1 min-w-[280px]">
                          {[0, 1, 2, 3, 4, 5, 6].map((offset) => {
                            const day = getDayOfWeek(offset);
                            const date = getDateNumber(offset);
                            const appts = provider.availability[day] || 0;
                            const isToday = offset === 0;
                            const hasAppts = appts > 0;

                            return (
                              <div key={offset} className="text-center">
                                <div className={`text-xs font-semibold mb-1 ${isToday ? 'text-gray-900' : 'text-gray-500'}`}>
                                  {day}
                                </div>
                                <div className={`text-xs mb-1 ${isToday ? 'text-gray-900' : 'text-gray-500'}`}>
                                  {date}
                                </div>
                                <div
                                  className={`text-sm font-bold py-2 px-1 rounded-lg ${
                                    hasAppts
                                      ? 'bg-yellow-300 text-gray-900'
                                      : 'bg-gray-100 text-gray-400'
                                  }`}
                                >
                                  {hasAppts ? `${appts}` : 'No'}
                                  <div className="text-xs font-normal">appts</div>
                                </div>
                              </div>
                            );
                          })}
                          <div className="flex items-center justify-center">
                            <button className="text-sm text-blue-600 hover:text-blue-700 font-semibold whitespace-nowrap">
                              More
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            ))}

            {providers.length > 0 && (
              <div className="text-center pt-6">
                <button className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold shadow-lg shadow-blue-200 transition-all duration-200 transform hover:scale-[1.02]">
                  Load more providers
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                  </svg>
                </button>
              </div>
            )}
          </div>

          {/* Map Sidebar */}
          <div className="lg:col-span-1">
            <div className="sticky top-6">
              <div className="mb-4 p-4 bg-white rounded-xl border-2 border-gray-200 shadow-md">
                <div>
                  <p className="text-sm text-gray-600">
                    Showing providers within <span className="font-bold text-gray-900">10 miles</span> of
                  </p>
                  <p className="text-sm font-bold text-blue-600 mt-1">{searchLocation}</p>
                </div>
                <button className="mt-3 w-full flex items-center justify-between px-4 py-3 rounded-lg border border-gray-200 hover:border-blue-600 text-left font-semibold text-gray-900 transition-all duration-200">
                  <span>Search by location</span>
                  <svg className="w-5 h-5 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                  </svg>
                </button>
              </div>

              <CareLocationsMap
                chiefComplaint={chiefComplaint}
                diagnosis={diagnosis}
                severity={severity}
                urgency={urgency}
                encounterId={encounterId}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Footer is rendered globally in layout */}
    </div>
  );
}


