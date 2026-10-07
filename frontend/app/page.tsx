import { LogIn } from "lucide-react";
import Link from "next/link";
import { Details } from "@/components/landing/Details";
import { Hero } from "@/components/landing/Hero";
import { HowItWorks } from "@/components/landing/HowItWorks";
import { Brand } from "@/components/ui/Brand";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

export default function Home() {
  return (
    <main className="frame">
      <div className="landing">
        <header className="topnav">
          <Brand />
          <nav className="navlinks">
            <a href="#how">How it works</a>
            <a href="#features">Features</a>
            <a href="#safety">Safety</a>
            <a href="#faq">FAQ</a>
          </nav>
          <div className="nav-actions">
            <Link href="/family/login" className="btn btn-ghost">
              <LogIn size={16} /> Login
            </Link>
            <Link href="/signup" className="btn btn-primary">
              Get started
            </Link>
          </div>
        </header>

        <Hero />
        <HowItWorks />
        <Details />

        <footer className="footer">
          <span>© {new Date().getFullYear()} ParentVox</span>
          <nav className="footer-links">
            <a href="#faq">FAQ</a>
            <a href={`${API_URL}/privacy`}>Privacy</a>
            <a href={`${API_URL}/terms`}>Terms</a>
            <Link href="/login">Team login</Link>
          </nav>
          <span>Not a medical or emergency service. In an emergency, call 112.</span>
        </footer>
      </div>
    </main>
  );
}
