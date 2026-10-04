import { LogIn } from "lucide-react";
import Link from "next/link";
import { Hero } from "@/components/landing/Hero";
import { HowItWorks } from "@/components/landing/HowItWorks";
import { Brand } from "@/components/ui/Brand";

export default function Home() {
  return (
    <main className="frame">
      <div className="landing">
        <header className="topnav">
          <Brand />
          <nav className="navlinks">
            <a href="#how">How it works</a>
            <a href="#how">Safety</a>
          </nav>
          <div className="nav-actions">
            <Link href="/login" className="btn btn-ghost">
              <LogIn size={16} /> Login
            </Link>
            <Link href="/signup" className="btn btn-primary">
              Get started
            </Link>
          </div>
        </header>

        <Hero />
        <HowItWorks />

        <footer className="footer">
          <span>© {new Date().getFullYear()} Alongside</span>
          <span>Not a medical or emergency service. In an emergency, call 112.</span>
        </footer>
      </div>
    </main>
  );
}
