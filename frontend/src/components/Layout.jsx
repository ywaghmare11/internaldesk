import Navbar from './Navbar';

export default function Layout({ children }) {
  return (
    <div>
      <Navbar />
      <div className="container-fluid mt-3 px-4">
        {children}
      </div>
    </div>
  );
}