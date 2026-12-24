"use client"

import TextType from '@/Components/TextType';
import Link from 'next/link';
import React from 'react';

const services = [
    {
        title: "Elderly Care",
        description: "Compassionate care for senior citizens with trained professionals.",
    },
    {
        title: "Baby Care",
        description: "Professional babysitting services for your little ones with experienced caregivers.",
    },
    {
        title: "Sick Care",
        description: "Specialized care for those recovering or managing health conditions.",
    },
];

const Services = () => {
    return (
        <div className='w-full max-w-[1440px] mb-[100px] mx-auto'>
            <div className='text-black text-3xl lg:text-[40px] font-bold text-center mb-10'>
                <TextType
                    as="h2"
                    text={"Services"}
                    typingSpeed={100}
                    pauseDuration={1500}
                    showCursor={false}
                    startOnVisible={true}
                    deletingSpeed={0}
                    loop={false}
                />
            </div>
            <div className='grid gap-y-5 grid-cols-1 lg:grid-cols-3 '>
                {services.map((service) => (
                    <Link
                        key={service.title}
                        href="/services"
                        className="block rounded-2xl focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#2563eb]"
                    >
                        <div className="card w-full max-w-96 bg-base-100 card-lg shadow-lg mx-auto transition-transform duration-300 hover:scale-105">
                            <div className="card-body">
                                <h2 className="card-title font-bold">{service.title}</h2>
                                <p className='text-justify'>{service.description}</p>
                                <p className='text-[#2563eb] font-medium text-left'>Explore services →</p>
                            </div>
                        </div>
                    </Link>
                ))}
            </div>

        </div>
    );
};

export default Services;
