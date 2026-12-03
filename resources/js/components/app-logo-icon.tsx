import { SVGAttributes } from 'react';

export default function AppLogoIcon(props: SVGAttributes<SVGElement>) {
    return (
        <svg {...props} viewBox="0 0 40 42" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
            <path d="M20 3C20 3 8 17.2 8 26.2C8 32.83 13.37 38.2 20 38.2C26.63 38.2 32 32.83 32 26.2C32 17.2 20 3 20 3Z" />
            <path d="M14.5 26.5C14.5 30 17.3 32.8 20.8 32.8" fill="none" stroke="white" strokeLinecap="round" strokeWidth="2" />
        </svg>
    );
}
