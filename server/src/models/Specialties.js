const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/db'); 

const Specialties = sequelize.define('Specialties', {
    id: {
        type: DataTypes.INTEGER,
        allowNull: false,
        primaryKey: true,
        autoIncrement: true,
        unique: true,
    },
    name: {
        type: DataTypes.STRING,
        allowNull: false,
    },
}, {
    tableName: 'specialties',
    timestamps: true,
    underscored: true,
    freezeTableName: true,
}); 

// Set up associations lazily or after Doctor is loaded to avoid circular requires
const DoctorSpecialty = require('./DoctorSpecialty');
Specialties.hasMany(DoctorSpecialty, { foreignKey: 'specialtyId', as: 'DoctorSpecialties' });
DoctorSpecialty.belongsTo(Specialties, { foreignKey: 'specialtyId', as: 'Specialty' });

module.exports = Specialties;
