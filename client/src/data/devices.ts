export type ConditionGrade = "EXCELLENT" | "GOOD" | "FAIR" | "POOR" | "UNSAFE";

export type Device = {
  id: string;
  name: string;
  description: string;
  conditionGrade: ConditionGrade;
  category: string;
  organisation: string;
  countryCode: string;
};

export const demoDevices: Device[] = [
  {
    id: "demo-1",
    name: "Manual Wheelchair",
    description:
      "A standard manual wheelchair designed to support everyday mobility and independent movement.",
    conditionGrade: "EXCELLENT",
    category: "Mobility",
    organisation: "Community Health Support",
    countryCode: "NG",
  },
  {
    id: "demo-2",
    name: "Walking Crutches",
    description:
      "Adjustable walking crutches designed to provide additional support during movement.",
    conditionGrade: "GOOD",
    category: "Mobility",
    organisation: "Community Health Support",
    countryCode: "NG",
  },
  {
    id: "demo-3",
    name: "Digital Hearing Aid",
    description:
      "A compact hearing support device designed to assist people with hearing difficulties.",
    conditionGrade: "EXCELLENT",
    category: "Hearing",
    organisation: "Inclusive Care Network",
    countryCode: "NG",
  },
  {
    id: "demo-4",
    name: "White Mobility Cane",
    description:
      "A lightweight mobility cane designed to support orientation and safer movement.",
    conditionGrade: "FAIR",
    category: "Visual Support",
    organisation: "Inclusive Care Network",
    countryCode: "NG",
  },
];

export const conditionStyles: Record<ConditionGrade, string> = {
  EXCELLENT: "bg-emerald-50 text-emerald-700",
  GOOD: "bg-blue-50 text-blue-700",
  FAIR: "bg-amber-50 text-amber-700",
  POOR: "bg-orange-50 text-orange-700",
  UNSAFE: "bg-red-50 text-red-700",
};

export const conditionLabels: Record<ConditionGrade, string> = {
  EXCELLENT: "Excellent",
  GOOD: "Good",
  FAIR: "Fair",
  POOR: "Poor",
  UNSAFE: "Unsafe",
};
