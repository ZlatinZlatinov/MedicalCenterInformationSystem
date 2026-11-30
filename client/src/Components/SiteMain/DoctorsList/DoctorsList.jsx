import { useCallback, useState } from 'react';
import { useSearchParams } from 'react-router';
import { getAllDoctors } from '../../../services/doctorService';
import { departmentNames, specialtyNames } from '../../../Constants/departments';
import { useAsync } from '../../../Hooks/useAsync';
import AsyncState from '../../Common/AsyncState';
import PageTitle from '../../Common/PageTitle';
import DoctorCard from './DoctorCard';

function DoctorsList() {
    const [searchParams, setSearchParams] = useSearchParams();
    const [name, setName] = useState('');

    const department = searchParams.get('department') || '';
    const specialty = searchParams.get('specialty') || '';

    const load = useCallback(() => getAllDoctors(department, specialty), [department, specialty]);
    const state = useAsync(load);

    function handleFilter({ target }) {
        const next = new URLSearchParams(searchParams);

        if (target.value) {
            next.set(target.name, target.value);
        } else {
            next.delete(target.name);
        }

        setSearchParams(next);
    }

    function clearFilters() {
        setName('');
        setSearchParams({});
    }

    const matches = (doctors) => doctors.filter((d) =>
        (d.username ?? '').toLowerCase().includes(name.trim().toLowerCase()));

    return (
        <section id="doctors-list">
            <div id="browse-doctors">
                <PageTitle title="Find a Doctor">Browse Doctors</PageTitle>

                <div className="search-doctors">
                    <div className="search-field">
                        <label htmlFor="searchDoctors">Name</label>
                        <input type="search" id="searchDoctors" value={name} onChange={(e) => setName(e.target.value)} />
                    </div>

                    <div>
                        <label htmlFor="department">Department</label>
                        <select name="department" id="department" onChange={handleFilter} value={department}>
                            <option value="">All Departments</option>
                            {departmentNames.map((d) => <option value={d} key={d}>{d}</option>)}
                        </select>
                    </div>

                    <div>
                        <label htmlFor="specialty">Specialty</label>
                        <select name="specialty" id="specialty" onChange={handleFilter} value={specialty}>
                            <option value="">All Specialties</option>
                            {specialtyNames.map((s) => <option value={s} key={s}>{s}</option>)}
                        </select>
                    </div>
                </div>
            </div>

            <AsyncState
                state={state}
                loadingText="Loading doctors…"
                isEmpty={(doctors) => matches(doctors).length === 0}
                empty={<>
                    <p>No doctors match your search. Try another name, department or specialty.</p>
                    <button type="button" className="btn blue-btn" onClick={clearFilters}>Show all doctors</button>
                </>}
            >
                {(doctors) => <>
                    <p className="result-count" role="status">
                        {matches(doctors).length} {matches(doctors).length === 1 ? 'doctor' : 'doctors'} found
                    </p>
                    <ul className="all-doctors">
                        {matches(doctors).map((doc) => <DoctorCard
                            key={doc.doctorId}
                            doctorId={doc.doctorId}
                            imgSrc={doc.profilePicture}
                            doctorName={doc.username}
                            department={doc.department}
                            specialty={doc.specialty}
                            experience={doc.experience}
                        />)}
                    </ul>
                </>}
            </AsyncState>
        </section>
    );
}

export default DoctorsList;
