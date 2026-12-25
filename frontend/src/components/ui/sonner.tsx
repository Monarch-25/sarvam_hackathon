import { Toaster as Sonner, type ToasterProps } from "sonner";
import {
  CircleCheckIcon,
  InfoIcon,
  TriangleAlertIcon,
  OctagonXIcon,
  Loader2Icon,
} from "lucide-react";

const Toaster = ({ ...props }: ToasterProps) => (
  <Sonner
    theme="dark"
    position="bottom-center"
    className="toaster group"
    icons={{
      success: <CircleCheckIcon className="size-4 text-[#22C57E]" />,
      info: <InfoIcon className="size-4 text-[#38BDF8]" />,
      warning: <TriangleAlertIcon className="size-4 text-[#F5B922]" />,
      error: <OctagonXIcon className="size-4 text-[#F0442B]" />,
      loading: <Loader2Icon className="size-4 animate-spin" />,
    }}
    style={
      {
        "--normal-bg": "#18181D",
        "--normal-text": "#F5F5F7",
        "--normal-border": "rgba(255,255,255,0.1)",
        "--border-radius": "var(--radius)",
      } as React.CSSProperties
    }
    {...props}
  />
);

export { Toaster };
