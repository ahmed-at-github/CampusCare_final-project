ALTER TYPE "timeline_event_type" ADD VALUE 'public_visibility_removed';

CREATE FUNCTION "prevent_public_visibility_reenable"() RETURNS trigger AS $$
BEGIN
  IF OLD."public_opt_in" = FALSE AND NEW."public_opt_in" = TRUE THEN
    RAISE EXCEPTION 'Public visibility cannot be re-enabled for a complaint' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER "complaints_public_visibility_one_way"
  BEFORE UPDATE OF "public_opt_in" ON "complaints"
  FOR EACH ROW EXECUTE FUNCTION "prevent_public_visibility_reenable"();
