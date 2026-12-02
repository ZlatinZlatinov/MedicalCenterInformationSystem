const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/db');

const DoctorSpecialty = sequelize.define('DoctorSpecialty', {
    id: {
        type: DataTypes.INTEGER,
        allowNull: false,
        primaryKey: true,
        autoIncrement: true,
        unique: true,
    },
    doctorId: {
        type: DataTypes.INTEGER,
        allowNull: false,
        references: {
            model: 'doctors',
            key: 'id',
        },
    },
    specialtyId: {
        type: DataTypes.INTEGER,
        allowNull: false,
        references: {
            model: 'specialties',
            key: 'id',
        },
    },
    isPrimary: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: false,
    },
}, {
    tableName: 'doctor_specialties',
    timestamps: true,
    underscored: true,
    freezeTableName: true,
});

module.exports = DoctorSpecialty;
