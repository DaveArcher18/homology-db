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
        The <Link href="/trust/">Trust</Link> page explains where the values come
        from and how to check the data.
      </p>
    </main>
  );
}
