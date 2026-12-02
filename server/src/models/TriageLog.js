const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/db');

// Metadata only: no symptoms and no user ID, because a user linked to a specialty is health data
const TriageLog = sequelize.define('TriageLog', {
    id: {
        type: DataTypes.INTEGER,
        allowNull: false,
        primaryKey: true,
        autoIncrement: true,
    },
    source: {
        type: DataTypes.ENUM('model', 'fallback', 'rules'),
        allowNull: false,
    },
    specialtyId: {
        type: DataTypes.INTEGER,
        allowNull: true,
        references: {
            model: 'specialties',
            key: 'id',
        },
    },
    fallbackReason: {
        type: DataTypes.STRING(32),
        allowNull: true,
    },
    model: {
        type: DataTypes.STRING,
        allowNull: true,
    },
    durationMs: {
        type: DataTypes.INTEGER,
        allowNull: false,
    },
}, {
    tableName: 'triage_logs',
    timestamps: true,
    updatedAt: false,
    underscored: true,
    freezeTableName: true,
});

module.exports = TriageLog;
