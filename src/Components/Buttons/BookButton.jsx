import Link from "next/link";

const BookButton = ({ serviceId }) => {
    return (
        <Link
            href={`/booking/${serviceId}`}
            className="block w-full text-center bg-[#2563eb] font-medium py-2.5 rounded-full text-white cursor-pointer hover:bg-blue-700 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563eb]"
        >
            Book Service
        </Link>
    );
};

export default BookButton;
