import type { Role } from "@/generated/prisma/enums";

export const ROLE_HOME: Record<Role, string> = {
  INSTRUCTOR: "/instructor",
  STUDENT: "/student",
};

export const ROLE_LABEL: Record<Role, string> = {
  INSTRUCTOR: "Instructor",
  STUDENT: "Student",
};
