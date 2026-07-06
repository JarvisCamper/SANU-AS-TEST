import { useState, useEffect, useContext } from "react";
import { createPortal } from "react-dom";
import { motion, AnimatePresence } from "framer-motion";
import { useTranslation } from "react-i18next";
import { X, Mail } from "lucide-react";
import { Button } from "@/components/ui/button";
import AuthModal from "@/components/auth/AuthModal";
import { useTimer } from "@/hooks/useTimer";
import { AuthContext } from "@/contexts/AuthContext";
import { useScrollDetect } from "../hooks/useScroll";

const STORAGE_KEY = "sanu_newsletter_dismissed";
const SHOW_DELAY_SECONDS = 15;

const NewsletterPopup = () => {
	const { t } = useTranslation();
	const [visible, setVisible] = useState(false);
	const [authOpen, setAuthOpen] = useState(false);
	const { completed, start, stop } = useTimer(SHOW_DELAY_SECONDS);
	const { user, loading } = useContext(AuthContext)!;

	useScrollDetect(() => {
		if (sessionStorage.getItem(STORAGE_KEY) || loading || user) return;
		start();
	}, 0);

	useEffect(() => {
		if (!completed) return;
		if (loading || user) return;
		if (sessionStorage.getItem(STORAGE_KEY)) return;
		setVisible(true);
	}, [completed, loading, user]);

	const dismiss = () => {
		stop();
		setVisible(false);
		sessionStorage.setItem(STORAGE_KEY, "1");
	};

	const handleSignup = () => {
		dismiss();
		setAuthOpen(true);
	};

	const portalTarget = typeof document === "undefined" ? null : document.body;
	const popupContent = (
		<AnimatePresence>
			{visible && (
				<>
					<motion.div
						initial={{ opacity: 0 }}
						animate={{ opacity: 1 }}
						exit={{ opacity: 0 }}
						transition={{ duration: 0.25 }}
						className="fixed inset-0 z-[1000] bg-foreground/40 backdrop-blur-sm"
						onClick={dismiss}
						aria-hidden="true"
					/>
					<motion.div className="fixed inset-0 z-[1001] flex items-center justify-center p-4">
						<motion.div
							role="dialog"
							aria-modal="true"
							aria-labelledby="newsletter-popup-title"
							initial={{ opacity: 0, y: 20, scale: 0.96 }}
							animate={{ opacity: 1, y: 0, scale: 1 }}
							exit={{ opacity: 0, y: 20, scale: 0.96 }}
							transition={{ duration: 0.3, ease: "easeOut" }}
							className="relative w-[calc(100%-2rem)] max-w-md overflow-hidden rounded-2xl border border-border bg-card shadow-2xl"
							onClick={(e) => e.stopPropagation()}
						>
							<button
								type="button"
								onClick={dismiss}
								className="absolute right-3 top-3 z-10 inline-flex h-9 w-9 items-center justify-center rounded-full text-muted-foreground transition hover:bg-foreground/5 hover:text-foreground"
								aria-label={t("newsletterPopup.close")}
							>
								<X className="h-4 w-4" />
							</button>

							<div className="px-6 pb-6 pt-8 text-center sm:px-8 sm:pt-10">
								<div className="mx-auto mb-4 inline-flex h-12 w-12 items-center justify-center rounded-full bg-primary/15 text-primary">
									<Mail className="h-6 w-6" aria-hidden="true" />
								</div>

								<h2
									id="newsletter-popup-title"
									className="text-xl font-bold text-foreground sm:text-2xl"
								>
									{t("newsletterPopup.title")}
								</h2>
								<p className="mt-2 text-sm leading-relaxed text-muted-foreground">
									{t("newsletterPopup.description")}
								</p>

								<div className="mt-5">
									<Button
										type="button"
										onClick={handleSignup}
										className="h-11 rounded-full bg-primary px-6 font-semibold text-primary-foreground hover:bg-primary/90"
									>
										{t("auth.signUp", "Opprett konto")}
									</Button>
								</div>

								<button
									type="button"
									onClick={dismiss}
									className="mt-4 text-xs font-medium text-muted-foreground transition hover:text-foreground"
								>
									{t("newsletterPopup.noThanks")}
								</button>
							</div>
						</motion.div>
					</motion.div>
				</>
			)}
		</AnimatePresence>
	);

	return (
		<>
			{portalTarget ? createPortal(popupContent, portalTarget) : popupContent}
			<AuthModal
				open={authOpen}
				onOpenChange={setAuthOpen}
				initialTab="signup"
			/>
		</>
	);
};

export default NewsletterPopup;
