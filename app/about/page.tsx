"use client";

import Link from "next/link";
import { useEffect } from "react";
import { useRouter } from "next/navigation";

export default function AboutPage() {
  const router = useRouter();

  useEffect(() => {
    router.replace("/trust/");
  }, [router]);

  return (
    <main className="wrap page">
      <p className="tag">About</p>
      <h1>This page has moved</h1>
      <p>
        Where the numbers come from, and how to check them, now lives at{" "}
        <Link href="/trust/">Trust</Link>.
      </p>
    </main>
  );
}
