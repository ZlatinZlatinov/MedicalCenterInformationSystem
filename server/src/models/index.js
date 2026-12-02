'use strict';

const fs = require('fs');
const path = require('path');
const Sequelize = require('sequelize');
const process = require('process');
const basename = path.basename(__filename);
const { sequelize } = require('../config/db');
const db = {};

fs
  .readdirSync(__dirname)
  .filter(file => {
    return (
      file.indexOf('.') !== 0 &&
      file !== basename &&
      file.slice(-3) === '.js' &&
      file.indexOf('.test.js') === -1
    );
  })
  .forEach(file => {
    const imported = require(path.join(__dirname, file));
    let model;
    if (imported && imported.prototype && imported.prototype instanceof Sequelize.Model) {
      model = imported;
    } else if (typeof imported === 'function') {
      model = imported(sequelize, Sequelize.DataTypes);
    } else {
      model = imported;
    }
    if (model && model.name) {
      db[model.name] = model;
    }
  });

// Setup mutual M:N associations between Doctor and Specialties
if (db.Doctor && db.Specialties && db.DoctorSpecialty) {
  if (!db.Specialties.associations.Doctors) {
    db.Specialties.belongsToMany(db.Doctor, {
      through: db.DoctorSpecialty,
      as: 'Doctors',
      foreignKey: 'specialtyId',
      otherKey: 'doctorId'
    });
  }
}

Object.keys(db).forEach(modelName => {
  if (db[modelName].associate) {
    db[modelName].associate(db);
  }
});

db.sequelize = sequelize;
db.Sequelize = Sequelize;

module.exports = db;
