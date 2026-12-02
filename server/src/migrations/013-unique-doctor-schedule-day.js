'use strict';

// One record per doctor and day. Of repeated records only the newest stays: what the doctor saved last.
// The deleted records cannot be restored by undoing this migration.
module.exports = {
  up: async (queryInterface, Sequelize) => {
    await queryInterface.sequelize.query(
      'DELETE older FROM `doctors_schedule` older JOIN `doctors_schedule` newer ' +
      'ON newer.`doctor_id` = older.`doctor_id` AND newer.`day_of_week` = older.`day_of_week` AND newer.`id` > older.`id`'
    );

    // Not doctor_id first: MySQL would drop the index of the foreign key, and undoing would then fail
    await queryInterface.addIndex('doctors_schedule', ['day_of_week', 'doctor_id'], {
      unique: true,
      name: 'unique_doctor_schedule_day',
    });
  },

  down: async (queryInterface, Sequelize) => {
    await queryInterface.removeIndex('doctors_schedule', 'unique_doctor_schedule_day');
  },
};
