import { registrationStatus } from "@/lib/season";
import Link from "next/link";
import Image from "next/image";

export default function Footer() {
  return (
    <footer id="contact" className="relative z-10 scroll-mt-20 bg-[#1a0002]/80 backdrop-blur-md mt-20 border-t-[3px] border-[#d9a43c] shadow-[0_-1px_0_#fae17e,0_-4px_0_#8a5a14]">
      <div className="container mx-auto px-4 sm:px-6 lg:px-8 py-12 md:py-16">
        <div className="max-w-6xl mx-auto">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 md:gap-12">
            {/* Organization Info */}
            <div className="space-y-4">
              <div className="mb-4">
                <Image
                  src="/images/s5/trust-logo.webp"
                  alt="Dr Abdul Shakeel Charitable Trust"
                  width={96}
                  height={96}
                  className="w-20 h-20 object-contain"
                />
              </div>
              <h3 className="text-xl font-bold poster-gold-text font-poster-serif mb-4">Dr Abdul Shakeel Charitable Trust</h3>
              <p className="text-[#F3E2C7] text-sm leading-relaxed">
                Presenting Qiraat Season-5, a National Level Qur&apos;an Recitation Competition.
              </p>
            </div>

            {/* Quick Links */}
            <div className="space-y-4">
              <h3 className="text-xl font-bold poster-gold-text font-poster-serif mb-4">Quick Links</h3>
              <ul className="space-y-2">
                {registrationStatus() !== "closed" && (
                  <li>
                    <Link href="/student/register" className="text-[#F3E2C7] hover:text-[#D4AF37] transition-colors text-sm">
                      Register Now
                    </Link>
                  </li>
                )}
                <li>
                  <a href="#about" className="text-[#F3E2C7] hover:text-[#D4AF37] transition-colors text-sm">
                    About Competition
                  </a>
                </li>
              </ul>
            </div>

            {/* Contact Info */}
            <div className="space-y-4">
              <h3 className="text-xl font-bold poster-gold-text font-poster-serif mb-4">Contact Us</h3>
              <div className="space-y-2 text-[#F3E2C7] text-sm">
                <p>
                  <span className="font-semibold text-[#D4AF37]">Phone:</span>{" "}
                  <a href="tel:9187415100" className="hover:text-[#D4AF37] transition-colors">
                    9187415100
                  </a>
                </p>
                <p className="pt-2">
                  <span className="font-semibold text-[#D4AF37]">Location:</span> Dakshina Kannada, Karnataka, India
                </p>
                <p>
                  <span className="font-semibold text-[#D4AF37]">Finale Venue:</span> Town Hall, Mangalore
                </p>
                <p>
                  <span className="font-semibold text-[#D4AF37]">Date:</span> Saturday, 16th January 2027
                </p>
                <p>
                  <span className="font-semibold text-[#D4AF37]">Instagram:</span>{" "}
                  <a href="https://instagram.com/dr.abdulshakeelcharitabletrust" target="_blank" rel="noopener noreferrer" className="hover:text-[#D4AF37] transition-colors break-all">@dr.abdulshakeelcharitabletrust</a>
                </p>
              </div>
            </div>
          </div>

          {/* Bottom Bar */}
          <div className="border-t border-[#D4AF37]/20 mt-12 pt-8">
            <div className="flex flex-col md:flex-row justify-between items-center gap-4">
              <p className="text-[#F3E2C7] text-sm text-center md:text-left">
                © {new Date().getFullYear()} Dr Abdul Shakeel Charitable Trust. All rights reserved.
              </p>
              <div className="flex items-center gap-2">
                <span className="text-[#F3E2C7] text-sm">Qiraat Competition Season-5</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
}



