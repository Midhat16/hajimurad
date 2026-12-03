import React from "react";
import About from "@/components/About";
import AboutTabs from "@/components/AboutTabs";

export const metadata = {
  title: "Haji Murad Eye Hospital Trust Gujranwala | About Best Eye Hospital in Gujranwala",
  description:
    "Learn about Haji Murad Eye Hospital Trust in Gujranwala — dedicated to charitable vision care, advanced eye surgery, and modern ophthalmic medical excellence.",
};

export default function AboutPage() {
  return (
    <>
      <About />
      <AboutTabs />
    </>
  );
}
