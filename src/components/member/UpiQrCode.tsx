'use client';

import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Download } from 'lucide-react';

interface UpiQrCodeProps {
  upiUri: string;
  upiId: string;
  amount: number;
  label: string;
}

export default function UpiQrCode({ upiUri, upiId, amount, label }: UpiQrCodeProps) {
  const [dataUrl, setDataUrl] = useState<string>('');

  useEffect(() => {
    let active = true;
    QRCode.toDataURL(upiUri, {
      width: 240,
      margin: 1,
      color: {
        dark: '#181A20',
        light: '#FFFFFF',
      },
    })
      .then((url) => {
        if (active) setDataUrl(url);
      })
      .catch(() => {
        if (active) setDataUrl('');
      });

    return () => {
      active = false;
    };
  }, [upiUri]);

  if (!dataUrl) {
    return (
      <div className="h-44 w-44 mx-auto rounded-2xl bg-white border border-[#FFD9C4] flex items-center justify-center text-[11px] font-semibold text-[#686B78]">
        Generating QR...
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center gap-2 pt-1">
      <div className="p-2.5 rounded-2xl bg-white border border-[#FFD9C4] shadow-xs">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={dataUrl}
          alt={`UPI QR code for ${upiId}`}
          width={168}
          height={168}
          className="w-40 h-40 rounded-lg block"
        />
      </div>
      <div className="flex items-center gap-2">
        <span className="text-[11px] font-semibold text-[#686B78]">
          Scan with GPay, PhonePe or Paytm
        </span>
        <a
          href={dataUrl}
          download={`chitflow-upi-qr-${amount}.png`}
          title={`Save QR for ${label}`}
          className="inline-flex items-center gap-1 text-[11px] font-bold text-[#FF5200] hover:underline"
        >
          <Download size={11} />
          Save
        </a>
      </div>
    </div>
  );
}

