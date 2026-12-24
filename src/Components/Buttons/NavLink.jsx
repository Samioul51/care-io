import Link from 'next/link';
import { usePathname } from 'next/navigation';
import React from 'react';

const NavLink = ({ href, children, onClick, className = '' }) => {
    const path = usePathname();

    const isActive = href === "/" ? path === "/" : path.startsWith(href);

    return (
        <Link
            aria-current={isActive ? "page" : undefined}
            onClick={onClick}
            className={`${isActive ? "text-[#2563eb]" : "text-[#4b5563]"} font-medium ${className}`}
            href={href}
        >
            {children}
        </Link>
    );
};

export default NavLink;
