import Image from 'next/image';
import Link from 'next/link';
import React from 'react';
import logo from '../../../../public/images/logo.png';

const Footer = () => {
    return (
        <div>
            <footer className="footer sm:footer-horizontal bg-black p-10 text-white">
                <nav>
                    <Link href={"/"} className='flex flex-col gap-1 items-center'>
                        <Image
                            alt="CARE.IO"
                            src={logo}
                            width={50}
                            height={50}
                        ></Image>
                        <p className="text-xl font-bold">CARE.<span className='text-[#2563eb]'>IO</span></p>
                    </Link>
                </nav>
                <nav>
                    <h6 className="footer-title">Company</h6>
                    <Link href={"/"} className="link link-hover">Home</Link>
                    <Link href={"/services"} className="link link-hover">Services</Link>
                </nav>
                <nav>
                    <h6 className="footer-title">Account</h6>
                    <Link href={"/my_bookings"} className="link link-hover">My Bookings</Link>
                    <Link href={"/login"} className="link link-hover">Login</Link>
                    <Link href={"/signup"} className="link link-hover">Sign Up</Link>
                </nav>
            </footer>
        </div>
    );
};

export default Footer;
