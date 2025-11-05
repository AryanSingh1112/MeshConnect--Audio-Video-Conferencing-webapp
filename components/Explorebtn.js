'use client';

import Image from "next/image";
import Link from "next/link";


const ExploreBtn = () => {
    return (
        <Link href="/create-meeting" className="mt-7 mx-auto flex items-center gap-2 px-4 py-2 rounded-xl" id="explore-btn">
            <span>Explore Meetings Section</span>
            <Image src="/right.png" alt="arrow-right" width={44} height={44}/>
        </Link>
    );
}

export default ExploreBtn