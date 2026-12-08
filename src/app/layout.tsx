import type {Metadata} from "next";import "./globals.css";import {Shell} from "@/components/shell";
export const metadata:Metadata={title:"ReachForge — Find your next opportunity",description:"Build meaningful connections with India's most ambitious startup founders."};
export default function RootLayout({children}:{children:React.ReactNode}){return <html lang="en"><body><Shell>{children}</Shell></body></html>}
