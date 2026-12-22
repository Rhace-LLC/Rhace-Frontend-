'use client';
import React, { type Dispatch, type SetStateAction } from 'react';
import RestaurantReviews from '@/pages/public/restaurants/_subcomponents/RestaurantReview';
import HotelOverview from './HotelOverview';
import Policies from './Policies';

interface HotelData {
  businessDescription?: string;
  policies?: Record<string, any>;
}

interface HotelInfoProps {
  data: HotelData;
  activeTab: string;
  setActiveTab: Dispatch<SetStateAction<string>>;
  id: string;
}

const HotelInfo = ({ data, activeTab, setActiveTab, id }: HotelInfoProps) => {
  const tabs = [
    {
      name: 'Details',
      tab: 'details',
    },
    {
      name: 'Policies',
      tab: 'policies',
    },
    {
      name: 'Reviews',
      tab: 'reviews',
    },
  ];

  return (
    <div>
      <div className="border-res-line border-b  overflow-auto w-full">
        <div className="w-max flex-nowrap flex">
          {tabs.map((tab, i) => (
            <button
              key={i}
              onClick={() => setActiveTab(tab.tab)}
              className={`p-3 w-max cursor-pointer font-semibold ${
                activeTab === tab.tab
                  ? 'border-b-2 text-res-brand border-res-brand'
                  : 'text-res-ink-muted'
              }`}
            >
              {tab.name}
            </button>
          ))}
        </div>
      </div>
      <div className="mt-4 px-4 md:px-0">
        {activeTab === 'details' && <HotelOverview desc={data.businessDescription} />}
        {activeTab === 'policies' && <Policies data={data.policies} />}
        {activeTab === 'reviews' && <RestaurantReviews restaurantId={id} />}
      </div>
    </div>
  );
};

export default HotelInfo;
