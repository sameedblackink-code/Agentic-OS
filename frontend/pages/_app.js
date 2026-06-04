import '../styles/globals.css';
import Layout from '../components/Layout';
import { Plus_Jakarta_Sans } from 'next/font/google';

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['300', '400', '500', '600', '700', '800'],
  variable: '--font-jakarta',
});

export default function App({ Component, pageProps }) {
  return (
    <div className={`${plusJakartaSans.className} min-h-screen flex flex-col`}>
      <Layout>
        <Component {...pageProps} />
      </Layout>
    </div>
  );
}
