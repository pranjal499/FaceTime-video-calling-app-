import '../../style.css'
import { Link } from 'react-router-dom';
import { useAuth } from '../../auth/auth-context';

export default function Navbar() {
    const { user, isLoading, logout } = useAuth();

    const handleLogout = async () => {
        try {
            await logout();
        } catch {
            // Auth forms own user-facing errors; navbar logout remains non-sensitive.
        }
    };

    return (
        <nav className='fixed top-0 left-0 z-50 w-full border-b border-[#1c1b1b]'>
            <div className="flex justify-between items-center px-[4rem] h-[5rem] bg-[#05050566] text-[#FFFFFF] backdrop-blur-xl">
                <div className="home-nav-container">
                    <Link className="inline-block" to="/" aria-label="Face Time home">
                        <h1 className="text-2xl primary-font font-extrabold tracking-tighter">Face Time</h1>
                    </Link>
                </div>
                <div className="home-nav-container font-medium">
                    {!isLoading && user ? (
                        <button className='p-2 mx-2 cursor-pointer transition-colors duration-300 hover:text-[#3739B8]' onClick={handleLogout} type='button'>Log Out</button>
                    ) : (
                        <>
                            <Link className='p-2 mx-2 cursor-pointer transition-colors duration-300 hover:text-[#3739B8]' to='/login'>Login</Link>
                            <Link className='mx-2 inline-block cursor-pointer rounded-full bg-[#3739B8] px-[24px] py-[12px] text-base font-semibold text-white transition-colors duration-300 hover:bg-[#BCBFE3] hover:text-[#0e0e0e]' to='/signup'>Sign Up</Link>
                        </>
                    )}
                </div>
            </div>
        </nav>
    )
}
