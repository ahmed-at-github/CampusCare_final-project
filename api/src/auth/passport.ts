import passport from "passport";
import { Strategy as LocalStrategy } from "passport-local";
import { authenticateCredentials, findSessionUserById } from "../services/users.js";

passport.use(new LocalStrategy(
  { usernameField: "email", passwordField: "password" },
  (email, password, done) => {
    authenticateCredentials(email, password).then((user) => done(null, user ?? false)).catch((error: unknown) => done(error as Error));
  },
));

passport.serializeUser((user, done) => {
  done(null, user.id);
});

passport.deserializeUser((id: string, done) => {
  findSessionUserById(id)
    .then((user) => done(null, user?.isActive ? user : false))
    .catch((error: unknown) => done(error as Error));
});

export { passport };
