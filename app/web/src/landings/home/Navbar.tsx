import '../../style.css'
import { Link } from 'react-router-dom';

export default function Navbar() {
    return (
        <nav className='fixed top-0 left-0 z-50 w-full border-b border-[#1c1b1b]'>
            <div className="flex justify-between items-center px-[4rem] h-[5rem] bg-[#05050566] text-[#FFFFFF] backdrop-blur-xl">
                <div className="home-nav-container">
                    <h1 className="text-2xl primary-font font-extrabold tracking-tighter">Face Time</h1>
                </div>
                <div className="home-nav-container font-medium">
                    <Link className='p-2 mx-2 cursor-pointer transition-colors duration-300 hover:text-[#3739B8]' to='/login'>Login</Link>
                    <button className='mx-2 cursor-pointer rounded-full bg-[#3739B8] px-[24px] py-[12px] text-base font-semibold text-white transition-colors duration-300 hover:bg-[#BCBFE3] hover:text-[#0e0e0e]'>Sign Up</button>
                </div>
            </div>
        </nav>
    )
}
