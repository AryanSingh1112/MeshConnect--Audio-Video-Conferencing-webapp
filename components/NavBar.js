import Link from "next/link";
import Image from "next/image";
import { UserButton } from "@clerk/nextjs";

const Navbar = () => {
    return (
        <header>
            <nav>
                <Link href='/' className="logo">
                    <Image src="/logo.png" alt="logo" width={24} height={24} />

                    <p>MeshConnect</p>
                </Link>

                <ul>
                    <Link href="/">Home</Link>
                    
                    <Link href="/create-meeting">Place Meeting</Link>

                    <UserButton />
                </ul>
            </nav>
        </header>
    )
}

export default Navbar