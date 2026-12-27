import { useForm } from "react-hook-form";
import { Link, useNavigate } from "react-router-dom";
import Input from "../form/input/InputField";
import Button from "../ui/button/Button";
import Label from "../form/Label";
import { Eye, EyeOff } from "lucide-react";
import Checkbox from "../form/input/Checkbox";
import { useState } from "react";
import { useDispatch } from "react-redux";
import { AppDispatch } from "../../reduxStore/store";
import { login } from "../../reduxStore/authSlice";
import apiClient from "../../api/client";
import GoogleAuthButton from "./GoogleAuthButton";

type FormData = {
  email: string;
  password: string;
};

export default function SignInForm() {
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<FormData>();
  const [showPassword, setShowPassword] = useState(false);
  const [isChecked, setIsChecked] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const navigate = useNavigate();
  const dispatch = useDispatch<AppDispatch>();

  const onSubmit = async (data: FormData) => {
    setError(null);
    try {
      const response = await apiClient.post("/user/login", data);
      const resData = response.data;

      if (response.status !== 200) throw new Error(resData.message || "Login failed");

      if (resData.userData && resData.token) {
        dispatch(
          login({
            user: resData.userData,
            token: resData.token,
          })
        );
        navigate("/");
      }
    } catch (err: any) {
      const msg = err?.response?.data?.message || (err as Error).message || "Sign in failed";
      setError(msg);
      console.error("Login error:", msg);
    }
  };

  return (
    <div className="flex flex-col flex-1">
      <div className="flex flex-col justify-center flex-1 w-full max-w-md mx-auto">
        <div className="mb-5 sm:mb-8">
          <span className="inline-flex items-center gap-2 text-xs font-semibold tracking-widest text-gray-500 dark:text-gray-400 uppercase">
            <span className="w-2 h-2 bg-lime-500" />
            Placement Cell
          </span>
          <h1 className="mb-2 mt-2 font-anton uppercase text-gray-800 text-title-sm dark:text-white/90 sm:text-title-md">
            Sign In
          </h1>
          <p className="text-sm text-gray-500 dark:text-gray-400">
            Enter your email and password to sign in!
          </p>
        </div>

        <GoogleAuthButton mode="signin" onError={setError} />

        {error && (
          <p className="mt-3 text-sm text-red-600 font-medium text-center dark:text-red-400">
            {error}
          </p>
        )}

        <div className="relative py-3 sm:py-5">
          <div className="absolute inset-0 flex items-center">
            <div className="w-full border-t border-gray-200 dark:border-gray-800"></div>
          </div>
          <div className="relative flex justify-center text-sm">
            <span className="p-2 text-gray-500 dark:text-gray-400 bg-white dark:bg-gray-900 sm:px-5 sm:py-2">
              Or
            </span>
          </div>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
          <div>
            <Label>Email</Label>
            <Input
              type="email"
              placeholder="info@gmail.com"
              {...register("email", { required: "Email is required" })}
              error={!!errors.email}
              hint={errors.email?.message}
            />
          </div>

          <div>
            <Label>Password</Label>
            <div className="relative">
              <Input
                type={showPassword ? "text" : "password"}
                placeholder="password"
                autoComplete="password"
                {...register("password", { required: "Password is required" })}
                error={!!errors.password}
                hint={errors.password?.message}
              />
              <span
                onClick={() => setShowPassword((prev) => !prev)}
                className="absolute right-4 top-1/2 -translate-y-1/2 cursor-pointer text-gray-500 dark:text-gray-400"
              >
                {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <Checkbox checked={isChecked} onChange={setIsChecked} />
            <span className="text-sm">Keep me logged in</span>
          </div>

          <Button type="submit" size="sm" className="w-full">
            Sign In
          </Button>
        </form>

        <div className="mt-5">
          <p className="text-sm font-normal text-center text-gray-700 dark:text-gray-400 sm:text-start">
            Don&apos;t have an account?{" "}
            <Link
              to="/signup"
              className="text-brand-500 hover:text-brand-600 dark:text-lime-400"
            >
              Register
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
