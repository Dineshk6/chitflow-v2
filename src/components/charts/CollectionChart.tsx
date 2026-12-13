'use client';

import React from 'react';
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';

export interface CollectionPoint {
  name: string;
  collections: number;
}

export default function CollectionChart({ data = [] }: { data?: CollectionPoint[] }) {
  if (!data.length) {
    return (
      <div className="h-[260px] w-full flex items-center justify-center text-xs font-semibold text-[#686B78]">
        No collection data available yet.
      </div>
    );
  }

  return (
    <div className="h-[300px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
          <defs>
            <linearGradient id="colorCollections" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#FF5200" stopOpacity={0.18} />
              <stop offset="95%" stopColor="#FF5200" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#ECEEF2" />
          <XAxis
            dataKey="name"
            axisLine={false}
            tickLine={false}
            tick={{ fontSize: 12, fill: '#686B78' }}
            dy={10}
          />
          <YAxis
            axisLine={false}
            tickLine={false}
            tick={{ fontSize: 12, fill: '#686B78' }}
            tickFormatter={(value) => `₹${value / 1000}k`}
          />
          <Tooltip
            contentStyle={{
              borderRadius: '14px',
              border: 'none',
              boxShadow: '0 10px 25px rgba(17,24,39,0.1)',
              backgroundColor: '#fff',
              fontSize: '12px',
            }}
            cursor={{ stroke: '#FF5200', strokeWidth: 2 }}
          />
          <Area
            type="monotone"
            dataKey="collections"
            stroke="#FF5200"
            strokeWidth={3}
            fillOpacity={1}
            fill="url(#colorCollections)"
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
