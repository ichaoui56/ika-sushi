"use client";

import { useActionState, useState, type FormEvent } from "react";
import Link from "next/link";
import { loginAction, registerAction, type AuthActionState } from "../../features/auth/actions";
import { useLocale } from "../i18n/LocaleProvider";
import { translate } from "../i18n/translations";
import "./AuthPage.css";

const PHONE_PATTERN = "(?:\\d(?:[\\s().-]*\\d){9}|\\+[1-9](?:[\\s().-]*\\d){7,14})";

const copy = {
  fr: { home: "Retour à l’accueil", welcome: "Bienvenue chez IKA Sushi", line: "Savourez l’authenticité", accent: "japonaise.", tagline: "Une expérience culinaire unique à chaque bouchée.", member: "Accès membre", join: "Rejoignez-nous", login: "Connexion", register: "Créer un compte", loginSub: "Connectez-vous pour accéder à votre compte.", registerSub: "Quelques informations suffisent pour créer votre compte.", name: "Nom complet", namePh: "Votre nom", email: "E-mail (facultatif)", identifier: "E-mail ou numéro de téléphone", identifierPh: "Adresse e-mail ou numéro de téléphone", phone: "Numéro de téléphone", password: "Mot de passe", passwordPh: "Saisissez votre mot de passe", confirm: "Confirmer le mot de passe", show: "Afficher le mot de passe", hide: "Masquer le mot de passe", submit: "Se connecter", wait: "Veuillez patienter…", noAccount: "Vous n’avez pas de compte ?", hasAccount: "Vous avez déjà un compte ?" },
  en: { home: "Back to home", welcome: "Welcome to IKA Sushi", line: "Savor authentic", accent: "Japanese taste.", tagline: "A unique culinary experience in every bite.", member: "Member access", join: "Join the table", login: "Sign in", register: "Create account", loginSub: "Sign in to access your account.", registerSub: "A few details are all it takes.", name: "Full name", namePh: "Your name", email: "Email (optional)", identifier: "Email or phone number", identifierPh: "Email address or phone number", phone: "Phone number", password: "Password", passwordPh: "Enter your password", confirm: "Confirm password", show: "Show password", hide: "Hide password", submit: "Sign in", wait: "Please wait…", noAccount: "No account yet?", hasAccount: "Already have an account?" },
  ar: { home: "العودة إلى الرئيسية", welcome: "مرحباً بكم في IKA Sushi", line: "تذوق الأصالة", accent: "اليابانية.", tagline: "تجربة طهي فريدة في كل لقمة.", member: "دخول الأعضاء", join: "انضم إلينا", login: "تسجيل الدخول", register: "إنشاء حساب", loginSub: "سجل الدخول للوصول إلى حسابك.", registerSub: "معلومات قليلة لإنشاء حسابك.", name: "الاسم الكامل", namePh: "اسمك", email: "البريد الإلكتروني (اختياري)", identifier: "البريد الإلكتروني أو رقم الهاتف", identifierPh: "البريد الإلكتروني أو رقم الهاتف", phone: "رقم الهاتف", password: "كلمة المرور", passwordPh: "أدخل كلمة المرور", confirm: "تأكيد كلمة المرور", show: "إظهار كلمة المرور", hide: "إخفاء كلمة المرور", submit: "تسجيل الدخول", wait: "يرجى الانتظار…", noAccount: "ليس لديك حساب؟", hasAccount: "لديك حساب؟" },
};

export default function AuthPageSection({ mode }: { mode: "login" | "register" }) {
  const isLogin = mode === "login";
  const { locale } = useLocale();
  const lang = locale === "en" || locale === "ar" ? locale : "fr";
  const t = copy[lang];
  const [visible, setVisible] = useState<Record<string, boolean>>({});
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const initialState: AuthActionState = { success: false, message: "" };
  const [loginState, loginFormAction, loginPending] = useActionState(loginAction, initialState);
  const [registerState, registerFormAction, registerPending] = useActionState(registerAction, initialState);
  const actionState = isLogin ? loginState : registerState;
  const pending = isLogin ? loginPending : registerPending;
  const actionErrorIsInline = !isLogin && ["Enter a valid phone number.", "Passwords do not match."].includes(actionState.message);

  const handleInvalid = (event: FormEvent<HTMLFormElement>) => {
    const field = event.target;
    if (!(field instanceof HTMLInputElement)) return;
    event.preventDefault();
    const message = field.validity.valueMissing
      ? "This field is required."
      : field.validity.typeMismatch
        ? "Enter a valid email address."
        : field.name === "phone" || field.validity.patternMismatch
          ? "Enter a valid phone number."
          : field.validity.tooShort
            ? "Enter at least 8 characters."
            : "Please check this field.";
    setFieldErrors((current) => ({ ...current, [field.name]: message }));
  };

  const clearFieldError = (fieldName: string) => {
    setFieldErrors((current) => {
      if (!current[fieldName]) return current;
      const next = { ...current };
      delete next[fieldName];
      return next;
    });
  };

  const getFieldError = (fieldName: string) => fieldErrors[fieldName]
    ?? (!isLogin && fieldName === "phone" && actionState.message === "Enter a valid phone number." ? actionState.message : undefined)
    ?? (!isLogin && fieldName === "confirmPassword" && actionState.message === "Passwords do not match." ? actionState.message : undefined);

  const field = (name: string, label: string, icon: string, props: React.InputHTMLAttributes<HTMLInputElement>) => {
    const error = getFieldError(name);
    const secret = props.type === "password";
    return (
      <div className="Ika-auth-field">
        <label htmlFor={`auth-${name}`}>{label}</label>
        <div className="Ika-auth-control">
          <i className={`fas ${icon}`} aria-hidden="true" />
          <input
            {...props}
            id={`auth-${name}`}
            name={name}
            type={secret && visible[name] ? "text" : props.type}
            aria-invalid={Boolean(error)}
            aria-describedby={error ? `auth-${name}-error` : undefined}
            onInput={() => clearFieldError(name)}
          />
          {secret && (
            <button type="button" aria-label={visible[name] ? t.hide : t.show} aria-pressed={Boolean(visible[name])} onClick={() => setVisible((v) => ({ ...v, [name]: !v[name] }))}>
              <i className={`fas ${visible[name] ? "fa-eye-slash" : "fa-eye"}`} aria-hidden="true" />
            </button>
          )}
        </div>
        {error && <p className="Ika-auth-field-error" id={`auth-${name}-error`} role="alert">{translate(error, locale)}</p>}
      </div>
    );
  };

  return (
    <main className="Ika-auth-page" dir={lang === "ar" ? "rtl" : "ltr"}>
      <div className="Ika-auth-shell">
        <Link className="Ika-auth-home" href="/">
          <i className="fas fa-arrow-left" aria-hidden="true" /> {t.home}
        </Link>

        <div className="Ika-auth-layout">
          <aside className="Ika-auth-brand" aria-label="IKA Sushi">
            <Link href="/" aria-label="IKA Sushi"><img src="/white-logo.png" alt="IKA Sushi" /></Link>
            <span>{t.welcome}</span>
            <h1>{t.line} <em>{t.accent}</em></h1>
            <p>{t.tagline}</p>
          </aside>

          <section className="Ika-auth-form-panel" aria-labelledby="Ika-auth-title">
            <span className="Ika-auth-step">{isLogin ? t.member : t.join}</span>
            <h2 id="Ika-auth-title">{isLogin ? t.login : t.register}</h2>
            <p>{isLogin ? t.loginSub : t.registerSub}</p>

            <form className="Ika-auth-form" action={isLogin ? loginFormAction : registerFormAction} onInvalid={handleInvalid}>
              {!isLogin && field("name", t.name, "fa-user", { type: "text", autoComplete: "name", placeholder: t.namePh, required: true })}
              {!isLogin && field("email", t.email, "fa-envelope", { type: "email", autoComplete: "email", placeholder: "you@example.com" })}
              {isLogin
                ? field("email", t.identifier, "fa-envelope", { type: "text", autoComplete: "username", placeholder: t.identifierPh, required: true })
                : field("phone", t.phone, "fa-phone-alt", { type: "tel", autoComplete: "tel", placeholder: "05 21 47 24 81", pattern: PHONE_PATTERN, title: translate("Use 10 digits or an international number with country code.", locale), required: true })}
              {field("password", t.password, "fa-lock", { type: "password", autoComplete: isLogin ? "current-password" : "new-password", placeholder: t.passwordPh, minLength: isLogin ? 1 : 8, required: true })}
              {!isLogin && field("confirmPassword", t.confirm, "fa-lock", { type: "password", autoComplete: "new-password", placeholder: t.confirm, minLength: 8, required: true })}
              {actionState.message && !actionErrorIsInline && (
                <p className="Ika-auth-field-error" role="alert">{translate(actionState.message, locale)}</p>
              )}
              <button className="Ika-auth-submit" type="submit" disabled={pending}>
                <span>{pending ? t.wait : isLogin ? t.submit : t.register}</span>
                <i className="fas fa-arrow-right" aria-hidden="true" />
              </button>
            </form>
          </section>
        </div>
      </div>
    </main>
  );
}