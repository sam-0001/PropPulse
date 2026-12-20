import ResendVerificationForm from '../components/auth/ResendVerificationForm';
import React, { useEffect, useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { CheckCircle, XCircle, Loader, ArrowLeft } from 'lucide-react';
import AuthHeader from '../components/auth/AuthHeader';
import { userAPI } from '../services/api';
import { useAuth } from '../contexts/AuthContext';

type VerificationStatus = 'loading' | 'success' | 'error';

const VerifyEmailPage: React.FC = () => {
  const { token } = useParams<{ token: string }>();
  const navigate = useNavigate();
  const { establishSession } = useAuth();
  const [status, setStatus] = useState<VerificationStatus>('loading');
  const [message, setMessage] = useState('');

  useEffect(() => {
    let cancelled = false;
    let redirect: ReturnType<typeof setTimeout>;
    const verifyEmail = async () => {
      if (!token) {
        setStatus('error');
        setMessage('Invalid verification link. No token provided.');
        return;
      }

      try {
        const { data } = await userAPI.verifyEmail(token);
        if (cancelled) return;
        if (data.success) {
          setStatus('success');
          setMessage(data.message || 'Your email has been verified successfully!');
          // If backend returned a token, log the user in automatically
          if (data.token && data.user) {
            establishSession(data.token, data.user);
            redirect = setTimeout(() => navigate('/'), 3000);
          } else {
            redirect = setTimeout(() => navigate('/signin'), 4000);
          }
        } else {
          setStatus('error');
          setMessage(data.message || 'Verification failed. Please try again.');
        }
      } catch (error: any) {
        if (cancelled) return;
        console.error('Email verification error:', error);
        setStatus('error');
        setMessage(
          error.response?.data?.message ||
          'Verification failed. The link may have expired or is invalid.'
        );
      }
    };

    verifyEmail();
    return () => { cancelled = true; clearTimeout(redirect); };
  }, [token, navigate, establishSession]);

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center py-12 px-4">
      <div className="max-w-[480px] w-full">
        {/* Logo */}
        <AuthHeader />

        {/* Card */}
        <div className="bg-white border border-[#E2E8F0] rounded-2xl p-8 shadow-xl">
          {status === 'loading' && (
            <div className="text-center py-8">
              <div className="w-16 h-16 bg-[#F0FDFA] rounded-full flex items-center justify-center mx-auto mb-6">
                <Loader className="w-8 h-8 text-[#0D9488] animate-spin" />
              </div>
              <h1 className="font-syne font-bold text-2xl text-[#0F2942] mb-3">
                Verifying Your Email
              </h1>
              <p className="font-manrope font-extralight text-sm text-[#475569]">
                Please wait while we verify your email address...
              </p>
            </div>
          )}

          {status === 'success' && (
            <div className="text-center py-4">
              <div className="w-16 h-16 bg-green-50 rounded-full flex items-center justify-center mx-auto mb-6">
                <CheckCircle className="w-8 h-8 text-green-500" />
              </div>
              <h1 className="font-syne font-bold text-2xl text-[#0F2942] mb-3">
                Email Verified!
              </h1>
              <p className="font-manrope font-extralight text-sm text-[#475569] mb-6">
                {message}
              </p>
              <p className="font-manrope text-xs text-[#9CA3AF] mb-6">
                Redirecting you now...
              </p>
              <Link
                to="/signin"
                className="w-full inline-block bg-[#0D9488] text-white font-manrope font-bold py-3 rounded-xl hover:bg-[#0F766E] transition-all text-center"
              >
                Sign In Now
              </Link>
            </div>
          )}

          {status === 'error' && (
            <div className="text-center py-4">
              <div className="w-16 h-16 bg-red-50 rounded-full flex items-center justify-center mx-auto mb-6">
                <XCircle className="w-8 h-8 text-red-500" />
              </div>
              <h1 className="font-syne font-bold text-2xl text-[#0F2942] mb-3">
                Verification Failed
              </h1>
              <p className="font-manrope font-extralight text-sm text-[#475569] mb-6">
                {message}
              </p>
              <div className="space-y-3">
                <Link
                  to="/signin"
                  className="w-full inline-block bg-[#0D9488] text-white font-manrope font-bold py-3 rounded-xl hover:bg-[#0F766E] transition-all text-center"
                >
                  Try Signing In
                </Link>
                <p className="font-manrope text-xs text-[#475569]">
                  Request a new verification link below.
                </p>
                <ResendVerificationForm />
              </div>
            </div>
          )}

          {/* Back to Home */}
          <Link
            to="/"
            className="flex items-center justify-center gap-2 mt-6 font-manrope font-medium text-sm text-[#64748B] hover:text-[#0D9488] transition-[color]"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Home
          </Link>
        </div>
      </div>
    </div>
  );
};

export default VerifyEmailPage;
