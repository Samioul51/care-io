import { getSingleService } from '@/actions/server/service';
import BookingForm from '@/Components/BookingForm/BookingForm';
import PageHeading from '@/Components/ui/PageHeading';
import { getCustomerProfile } from '@/actions/server/marketplace';
import { notFound } from 'next/navigation';
import React from 'react';

const Booking = async ({ params }) => {
    const { id } = await params;
    const service = await getSingleService(id);

    if (!service) {
        notFound();
    }

    const profile = await getCustomerProfile();
    return <div className="care-container py-10 sm:py-14"><PageHeading eyebrow="Secure checkout" title="Plan your care." description="Choose the time and location that work for your family. We check caregiver availability before opening Stripe Checkout." /><BookingForm service={service} savedAddresses={profile?.savedAddresses || []} /></div>;
};

export default Booking;
