import type { Role } from "@/db/schema";

export type Team = {
  id: string;
  name: string;
  description: string | null;
  role: Role;
  archived: boolean;
  people: number | null;
  coaches: string[];
};

export type AreaSummary = {
  areaId: string;
  average: number;
  lowest: number;
  highest: number;
  people: number;
};

export type TrendPoint = AreaSummary & { month: string };

export type HeatmapRow = {
  userId: string;
  name: string;
  takenAt: Date | null;
  scores: Readonly<Record<string, number>>;
};

export type Alert = {
  userId: string;
  name: string;
  lastWheelAt: Date | null;
  isStale: boolean;
  overdue: number;
};

export type Comment = {
  id: string;
  author: string;
  isMine: boolean;
  areaId: string;
  body: string;
  createdAt: Date;
};

export type RecentComment = Comment & { wheelId: string | null };
