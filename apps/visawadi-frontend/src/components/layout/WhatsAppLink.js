"use client";

import { reportWhatsappClick } from "@travel-suite/frontend-shared/utils/whatsappConversion";

export default function WhatsAppLink({ href, className = "", children, ...rest }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      onClick={reportWhatsappClick}
      className={className}
      {...rest}
    >
      {children}
    </a>
  );
}
