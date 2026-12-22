import { useState } from 'react';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardFooter, CardHeader } from '@/components/ui/card';
import { Eye, EyeOff, Loader2 } from 'lucide-react';
import HeroImage from '@/components/auth/HeroImage';
import { toast } from 'react-toastify';
import { useNavigate } from 'react-router';
import logo from '@/public/images/Rhace-11.png';
import { authService } from '@/services/auth.service';
import { parseRequestError } from '@/services/request_helpers';

const getCurrentYear = () => new Date().getFullYear();

interface PasswordStrengthMeterProps {
  strength: number;
}

const PasswordStrengthMeter = ({ strength }: PasswordStrengthMeterProps) => {
  const getStrengthLabel = (score: number) => {
    if (score <= 2) return 'Weak';
    if (score <= 4) return 'Medium';
    return 'Strong';
  };

  const getStrengthColor = (score: number) => {
    if (score <= 2) return 'bg-red-600';
    if (score <= 4) return 'bg-yellow-600';
    return 'bg-green-600';
  };

  return (
    <div className="flex flex-col space-y-1">
      <div className="flex items-center">
        <div className={`h-2 w-full rounded ${getStrengthColor(strength)}`} />
        <span className="ml-2 text-sm font-medium">{getStrengthLabel(strength)}</span>
      </div>
      <div className="flex flex-col justify-between text-xs text-gray-500">
        <span>Password must be at least 8 characters long</span>
        <span>Include uppercase and lowercase letters</span>
        <span>Include numbers</span>
        <span>Include symbols</span>
        <span>Longer passwords are stronger</span>
      </div>
    </div>
  );
};

const Signup = () => {
  const navigate = useNavigate();
  const [isLoading, setIsloading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [error, setError] = useState({
    businessName: '',
    email: '',
    password: '',
    confirmPassword: '',
  });
  const [vendorType, setVendorType] = useState<'hotel' | 'restaurant' | 'club' | ''>('');
  const [formData, setFormData] = useState({
    businessName: '',
    email: '',
    password: '',
    confirmPassword: '',
  });

  const handleRegister = async () => {
    try {
      if (!formValidation()) {
        return;
      }
      if (!vendorType) {
        toast.error('Choose what kind of venue you run.');
        return;
      }
      setError({ email: '', password: '', businessName: '', confirmPassword: '' });
      setIsloading(true);
      await authService.vendorRegister({ ...formData, vendorType });
      toast.success('Congratulations!. Next: verify your email');
      // FIX: Keep the structural URL layout raw, and ONLY encode the raw dynamic email variable
      const safeEmail = encodeURIComponent(formData.email);
      // Ensure the path starts with an absolute / so it navigates from the domain root
      navigate(`/auth/vendor/otp?email=${safeEmail}`);
    } catch (err) {
      const parsedError = parseRequestError(err);
      console.log('err', parsedError);
      toast.error(parsedError);
    } finally {
      setIsloading(false);
    }
  };

  const getPasswordStrength = (password: string) => {
    let strength = 0;
    if (password.length >= 8) strength++;
    if (/[A-Z]/.test(password)) strength++;
    if (/[a-z]/.test(password)) strength++;
    if (/[0-9]/.test(password)) strength++;
    if (/[^A-Za-z0-9]/.test(password)) strength++;
    if (password.length >= 12) strength++;
    return strength;
  };

  const strength = getPasswordStrength(formData.password);

  const formValidation = () => {
    // Basic validation logic
    if (!formData.businessName) {
      setError((prev) => ({ ...prev, businessName: 'Business Name is required.' }));
      return false;
    }
    if (!formData.email) {
      setError((prev) => ({ ...prev, email: 'Email is required.' }));
      return false;
    }
    if (!formData.password) {
      setError((prev) => ({ ...prev, password: 'Password is required.' }));
      return false;
    }
    if (formData.password.length < 8) {
      setError((prev) => ({ ...prev, password: 'Password must be at least 8 characters.' }));
      return false;
    }
    if (formData.password !== formData.confirmPassword) {
      setError((prev) => ({ ...prev, confirmPassword: 'Passwords do not match.' }));
      return false;
    }
    return true;
  };

  const handleInputChange = (field: keyof typeof formData, value: string) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
  };
  return (
    <div className="w-full h-screen flex p-4 bg-white">
      <div className="flex-1 h-full overflow-y-auto hide-scrollbar">
        <div className="min-h-screen flex items-center justify-center ">
          <Card className="w-full max-w-md bg-white shadow-none p-0 border-none">
            <CardHeader className="text-center pb-6">
              <div className="flex items-center justify-center gap-2">
                <img src={logo} alt="Rhace Logo" className="w-20 h-20 object-contain" />
              </div>
              <h1 className="text-2xl font-semibold text-gray-900 mb-2">Create an Account</h1>
              <p className="text-sm text-gray-600">
                Join now to streamline your experience from day one.
              </p>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <p className="text-sm font-medium text-gray-700">What do you run?</p>
                <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Venue type">
                  {(
                    [
                      ['hotel', 'Hotel'],
                      ['restaurant', 'Restaurant'],
                      ['club', 'Club'],
                    ] as const
                  ).map(([value, label]) => (
                    <button
                      key={value}
                      type="button"
                      role="radio"
                      aria-checked={vendorType === value}
                      onClick={() => setVendorType(value)}
                      className={`h-11 rounded-xl text-sm font-semibold transition-colors ${
                        vendorType === value
                          ? 'bg-[#0A6C6D] text-white'
                          : 'bg-gray-100 text-gray-700 hover:bg-[#E0F2F1]'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="businessName" className="text-sm font-medium text-gray-700">
                  Business Name
                </Label>
                <div className="relative">
                  {/* <Store className="absolute left-3 top-3.5 h-4 w-4 text-[#8a8f9a]" strokeWidth={1.25} /> */}
                  <input
                    id="businessName"
                    type="text"
                    value={formData.businessName}
                    placeholder="Enter your buisness name"
                    onChange={(e) => handleInputChange('businessName', e.target.value)}
                    className="w-full h-10 sm:h-12 rounded-md border-gray-100 bg-gray-100 
                        text-black text-sm placeholder-[#a0a3a8]
                        focus:outline-none focus:border-[#0A6C6D] focus:ring-1 focus:ring-[#0A6C6D]
                        hover:border-[#0A6C6D] transition-all duration-300 ease-in-out pl-3"
                  />
                </div>
                {error.businessName && (
                  <p className="text-sm text-red-600 mt-1">{error.businessName}</p>
                )}
              </div>
              <div className="space-y-2">
                <Label htmlFor="email" className="text-sm font-medium text-gray-700">
                  Email
                </Label>
                <div className="relative">
                  {/* <Mail className="absolute left-3 top-3.5 h-4 w-4 text-[#8a8f9a]" strokeWidth={1.25} /> */}
                  <input
                    id="email"
                    type="email"
                    placeholder="Enter your business email"
                    value={formData.email}
                    onChange={(e) => handleInputChange('email', e.target.value)}
                    className="w-full h-10 sm:h-12 rounded-md border-gray-100 bg-gray-100 
                        text-black text-sm placeholder-[#a0a3a8]
                        focus:outline-none focus:border-[#0A6C6D] focus:ring-1 focus:ring-[#0A6C6D]
                        hover:border-[#0A6C6D] transition-all duration-300 ease-in-out pl-3"
                  />
                </div>
                {error.email && <p className="text-sm text-red-600 mt-1">{error.email}</p>}
              </div>
              <div className="space-y-2">
                <Label htmlFor="password" className="text-sm font-medium text-gray-700">
                  Password
                </Label>
                <div className="relative">
                  {/* <Lock className="absolute left-3 top-3.5 h-4 w-4 text-[#8a8f9a]" strokeWidth={1.25} /> */}
                  <input
                    id="password"
                    type={showPassword ? 'text' : 'password'}
                    value={formData.password}
                    placeholder="********"
                    onChange={(e) => handleInputChange('password', e.target.value)}
                    className="w-full h-10 sm:h-12 rounded-md border-gray-100 bg-gray-100 
                        text-black text-sm placeholder-[#a0a3a8]
                        focus:outline-none focus:border-[#0A6C6D] focus:ring-1 focus:ring-[#0A6C6D]
                        hover:border-[#0A6C6D] transition-all duration-300 ease-in-out pl-3"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                  >
                    {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
                {error.password && <p className="text-sm text-red-600 mt-1">{error.password}</p>}
              </div>
              <div className="space-y-2">
                <Label htmlFor="confirmPassword" className="text-sm font-medium text-gray-700">
                  Confirm Password
                </Label>
                <div className="relative">
                  {/* <Lock className="absolute left-3 top-3.5 h-4 w-4 text-[#8a8f9a]" strokeWidth={1.25} /> */}
                  <input
                    id="confirmPassword"
                    type={showConfirmPassword ? 'text' : 'password'}
                    value={formData.confirmPassword}
                    placeholder="********"
                    onChange={(e) => handleInputChange('confirmPassword', e.target.value)}
                    className="w-full h-10 sm:h-12 rounded-md border-gray-100 bg-gray-100 
                        text-black text-sm placeholder-[#a0a3a8]
                        focus:outline-none focus:border-[#0A6C6D] focus:ring-1 focus:ring-[#0A6C6D]
                        hover:border-[#0A6C6D] transition-all duration-300 ease-in-out pl-3"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                  >
                    {showConfirmPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
                {error.confirmPassword && (
                  <p className="text-sm text-red-600 mt-1">{error.confirmPassword}</p>
                )}
              </div>
              {formData.password && (
                <div className="w-full mt-2">
                  <PasswordStrengthMeter strength={strength} />
                </div>
              )}
              <button
                disabled={
                  !formData.businessName ||
                  !formData.email ||
                  !formData.password ||
                  !formData.confirmPassword ||
                  strength < 3
                }
                onClick={handleRegister}
                className="w-full py-6 rounded-md bg-[#0A6C6D] text-white text-sm font-light transition-transform duration-200 hover:shadow-lg hover:bg-[#0A6C6D] disabled:opacity-60 disabled:cursor-not-allowed flex items-center justify-center"
              >
                {isLoading ? (
                  <span className="flex items-center gap-2">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Loading...</span>
                  </span>
                ) : (
                  'Register'
                )}
              </button>
            </CardContent>
            <CardFooter className="flex flex-col space-y-4 pt-6">
              <p className="text-sm text-center text-[#0A6C6D] hover:text-[#074f55] transition-all font-light">
                Already Have An Account?{' '}
                <a href="/auth/vendor/login" className="text-[#0a646d] hover:underline font-medium">
                  Sign In
                </a>
              </p>
              <div className="flex flex-col md:flex-row justify-between items-center w-full text-xs text-gray-500">
                <span>Copyright © {getCurrentYear()} Rhace Enterprises LTD.</span>
                <a href="#" className="hover:underline">
                  Privacy Policy
                </a>
              </div>
            </CardFooter>
          </Card>
        </div>
      </div>
      <HeroImage role="vendor" />
    </div>
  );
};

export default Signup;
