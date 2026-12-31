import type React from "react";
import {
  Folder,
  Zap,
  Server,
  CodeXml,
  Activity,
  PenTool,
  Blocks,
  Coffee,
  LayoutGrid,
  Star,
  Globe,
} from "lucide-react";
export const icons: Record<string, typeof Folder> = {
  folder: Folder,
  zap: Zap,
  server: Server,
  "code-xml": CodeXml,
  activity: Activity,
  "pen-tool": PenTool,
  blocks: Blocks,
  coffee: Coffee,
  "layout-grid": LayoutGrid,
  star: Star,
  globe: Globe,
};

export function IconButton({
  title,
  click,
  children,
}: {
  title: string;
  click: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      className="icon"
      title={title}
      aria-label={title}
      onClick={click}
    >
      {children}
    </button>
  );
}
