-- Owner-selected readers remain distinct from automatic sharing and escalation grants.
ALTER TYPE "complaint_viewer_reason" ADD VALUE 'responsible';
ALTER TYPE "timeline_event_type" ADD VALUE 'responsible_viewers_updated';
