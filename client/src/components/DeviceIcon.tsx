import { Ear, Eye, Footprints, Package } from "lucide-react";

interface DeviceIconProps {
  categoryName?: string;
  size?: number;
}

/** Category-aware glyph for device cards (avoids one icon for every device). */
function DeviceIcon({ categoryName = "", size = 24 }: DeviceIconProps) {
  const name = categoryName.toLowerCase();
  if (name.includes("hearing")) return <Ear size={size} aria-hidden="true" />;
  if (name.includes("visual") || name.includes("vision"))
    return <Eye size={size} aria-hidden="true" />;
  if (name.includes("mobility"))
    return <Footprints size={size} aria-hidden="true" />;
  return <Package size={size} aria-hidden="true" />;
}

export default DeviceIcon;
