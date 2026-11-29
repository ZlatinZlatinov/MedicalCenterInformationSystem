'use strict';

// MySQL has no partial indexes, but a unique index ignores NULLs: active_slot is NULL for
// cancelled appointments, so only the others are kept unique per doctor, date and time.
module.exports = {
  up: async (queryInterface, Sequelize) => {
    await queryInterface.sequelize.query(
      "ALTER TABLE `appointments` ADD COLUMN `active_slot` TINYINT GENERATED ALWAYS AS (CASE WHEN `status` = 'cancelled' THEN NULL ELSE 1 END) VIRTUAL"
    );

    await queryInterface.addIndex('appointments', ['doctor_id', 'appointment_date', 'appointment_time', 'active_slot'], {
      unique: true,
      name: 'unique_doctor_active_slot',
    });

    await queryInterface.removeIndex('appointments', 'unique_doctor_datetime');
  },

  // Fails while a cancelled slot has been booked again: the old index does not allow such rows
  down: async (queryInterface, Sequelize) => {
    await queryInterface.addIndex('appointments', ['doctor_id', 'appointment_date', 'appointment_time'], {
      unique: true,
      name: 'unique_doctor_datetime',
    });

    await queryInterface.removeIndex('appointments', 'unique_doctor_active_slot');
    await queryInterface.removeColumn('appointments', 'active_slot');
  },
};
