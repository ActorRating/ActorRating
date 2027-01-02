"use client";
import { HomeLayout } from "./HomeLayout";

export function SignedInLayout({ children }: { children: React.ReactNode }) {
  return <HomeLayout>{children}</HomeLayout>;
}
