-- Existing timestamps cover their entire millisecond. New reads also track the last message at that instant.
ALTER TABLE `ConversationParticipant` ADD COLUMN `last_read_message_id` INTEGER NULL;
